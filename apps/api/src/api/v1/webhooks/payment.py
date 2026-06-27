"""Payment webhook handler — Mercado Pago and other providers.

Receives payment status notifications and updates order/payment state.
Supports idempotency via external_id deduplication.
"""

from __future__ import annotations

import json
from datetime import UTC, datetime
from uuid import UUID

from fastapi import APIRouter, Depends, Header, HTTPException, Request
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from apps.api.src.core.database import get_db
from apps.api.src.core.logging import get_logger
from apps.api.src.core.security import decrypt_value
from apps.api.src.domain.commerce_events import emit_commerce_event
from apps.api.src.domain.events.outbox import emit_event
from apps.api.src.domain.notifications import NotificationEvent
from apps.api.src.infrastructure.db.models import Order, OrderPayment, OrderStatusHistory, Store
from apps.api.src.infrastructure.payments.base import PaymentProvider, PaymentResult
from apps.api.src.infrastructure.payments.factory import get_provider_by_name
from apps.api.src.infrastructure.payments.mercado_pago import verify_mp_webhook
from apps.api.src.infrastructure.payments.stripe_checkout import verify_stripe_webhook
from apps.api.src.infrastructure.services.stock_reservations import consume_order_reservations

router = APIRouter()
logger = get_logger(__name__)


@router.post("/payment/{provider}/{store_id}")
async def payment_webhook(
    provider: str,
    store_id: UUID,
    request: Request,
    x_signature: str | None = Header(None, alias="X-Signature"),
    x_request_id: str | None = Header(None, alias="X-Request-Id"),
    stripe_signature: str | None = Header(None, alias="Stripe-Signature"),
    db: AsyncSession = Depends(get_db),
) -> dict:
    """Handle payment provider webhook.

    Supported providers:
      - mercado_pago: PIX/boleto IPN via X-Signature header
      - fake: Dev/test noop handler

    Idempotent: duplicate events for the same external_id are acknowledged
    without changing state.
    """
    store = (
        await db.execute(select(Store).where(Store.id == store_id, Store.is_active.is_(True)))
    ).scalar_one_or_none()
    if store is None:
        raise HTTPException(status_code=404, detail="Store not found")

    try:
        store_settings = json.loads(store.settings) if store.settings else {}
    except json.JSONDecodeError:
        raise HTTPException(status_code=503, detail="Store payment settings are invalid") from None

    raw_body = await request.body()
    raw_body_str = raw_body.decode()

    try:
        payload = json.loads(raw_body_str)
    except json.JSONDecodeError:
        raise HTTPException(status_code=400, detail="Invalid JSON payload") from None

    if provider == "mercado_pago":
        encrypted_secret = store_settings.get("mercado_pago_webhook_secret", "")
        secret = decrypt_value(encrypted_secret) if encrypted_secret else ""
        data_id = request.query_params.get("data.id") or str(payload.get("data", {}).get("id", ""))
        if not x_signature or not verify_mp_webhook(
            raw_body_str,
            x_signature,
            secret=secret,
            request_id=x_request_id,
            data_id=data_id,
        ):
            raise HTTPException(status_code=400, detail="Invalid signature")
    elif provider == "stripe":
        encrypted_secret = store_settings.get("stripe_webhook_secret", "")
        secret = decrypt_value(encrypted_secret) if encrypted_secret else ""
        if not stripe_signature or not verify_stripe_webhook(
            raw_body_str, stripe_signature, secret=secret
        ):
            raise HTTPException(status_code=400, detail="Invalid signature")
    elif provider != "fake":
        raise HTTPException(status_code=404, detail="Unknown provider")

    # Route to the correct provider based on URL path, NOT global setting
    try:
        provider_instance: PaymentProvider = get_provider_by_name(provider, store=store)
        result: PaymentResult = await provider_instance.handle_webhook(payload)
    except ValueError:
        return {"status": "error", "detail": f"Unknown provider: {provider}"}
    except Exception:
        # Log the error internally; don't leak details to caller
        logger.exception("payment_webhook_processing_failed", provider=provider)
        return {"status": "error", "detail": "Internal processing error"}

    if not result.provider_id:
        return {"status": "acknowledged", "action": "ignored"}

    # Idempotency: check if this payment notification was already processed
    existing_payment = await db.execute(
        select(OrderPayment)
        .join(Order, Order.id == OrderPayment.order_id)
        .where(
            OrderPayment.provider == provider,
            OrderPayment.external_id == result.provider_id,
            Order.store_id == store.id,
        )
        .with_for_update()
    )
    payment = existing_payment.scalar_one_or_none()

    if payment:
        # Map provider status to payment status
        provider_status = result.status
        if provider_status == "approved":
            new_status = "approved"
        elif provider_status in ("rejected", "cancelled", "refunded", "charged_back", "failed"):
            new_status = "failed"
        else:
            new_status = "pending"  # pending, in_process, unknown

        old_status = payment.status
        if old_status != new_status:
            payment.status = new_status
            if new_status == "approved":
                payment.paid_at = datetime.now(UTC)

            # Update parent order
            order_result = await db.execute(
                select(Order).where(Order.id == payment.order_id, Order.store_id == store.id)
            )
            order = order_result.scalar_one_or_none()
            if order:
                old_order_status = order.status
                if new_status == "approved":
                    order.status = "paid"
                    await consume_order_reservations(db, order.id)
                elif new_status == "failed" and order.status == "pending_payment":
                    order.status = "payment_failed"
                    logger.warning(
                        "payment_webhook_failed",
                        store_id=str(order.store_id) if order.store_id else None,
                        order_id=str(order.id),
                        payment_id=str(payment.id),
                        provider=provider,
                        provider_id=result.provider_id,
                        provider_status=provider_status,
                    )

                if old_order_status != order.status:
                    db.add(
                        OrderStatusHistory(
                            order_id=order.id,
                            old_status=old_order_status,
                            new_status=order.status,
                            changed_by=None,
                            note=f"Webhook {provider}: {new_status}",
                        )
                    )
                if new_status == "approved":
                    await emit_commerce_event(
                        db,
                        event="payment.approved",
                        store_id=order.store_id,
                        tenant_id=store.tenant_id,
                        aggregate_type="payment",
                        aggregate_id=payment.id,
                        payload={"order_id": str(order.id), "provider": provider},
                    )
                    # Notify the customer that payment was confirmed (email/WhatsApp).
                    await emit_event(
                        session=db,
                        aggregate_type="order",
                        aggregate_id=str(order.id),
                        event_type=NotificationEvent.ORDER_PAID.value,
                        payload={
                            "order_id": str(order.id),
                            "store_id": str(store.id),
                            "order_number": order.order_number,
                            "customer_name": order.customer_name,
                            "customer_email": order.customer_email,
                            "customer_phone": order.customer_phone,
                            "total": float(order.total),
                            "payment_method": provider,
                        },
                    )
            await db.commit()

        return {
            "status": "updated" if old_status != new_status else "duplicate",
            "payment_id": str(payment.id),
            "payment_status": payment.status,
        }

    return {
        "status": "acknowledged",
        "provider_id": result.provider_id,
        "detail": "Payment not found in local database",
    }
