"""Payment webhook handler — Mercado Pago and other providers.

Receives payment status notifications and updates order/payment state.
Supports idempotency via external_id deduplication.
"""

from __future__ import annotations

from datetime import UTC, datetime

from fastapi import APIRouter, Depends, Header, HTTPException, Request
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from apps.api.src.core.database import get_db
from apps.api.src.core.logging import get_logger
from apps.api.src.domain.commerce_events import emit_commerce_event
from apps.api.src.infrastructure.db.models import Order, OrderPayment, OrderStatusHistory, Store
from apps.api.src.infrastructure.payments.base import PaymentProvider, PaymentResult
from apps.api.src.infrastructure.payments.factory import get_provider_by_name
from apps.api.src.infrastructure.payments.mercado_pago import verify_mp_webhook

router = APIRouter()
logger = get_logger(__name__)


@router.post("/payment/{provider}")
async def payment_webhook(
    provider: str,
    request: Request,
    x_signature: str | None = Header(None, alias="X-Signature"),
    db: AsyncSession = Depends(get_db),
) -> dict:
    """Handle payment provider webhook.

    Supported providers:
      - mercado_pago: PIX/boleto IPN via X-Signature header
      - fake: Dev/test noop handler

    Idempotent: duplicate events for the same external_id are acknowledged
    without changing state.
    """
    # Read raw body for signature verification (Mercado Pago signs raw bytes)
    raw_body = await request.body()
    raw_body_str = raw_body.decode()

    # Verify signature using raw body
    if provider == "mercado_pago":
        if not x_signature or not verify_mp_webhook(raw_body_str, x_signature):
            raise HTTPException(status_code=400, detail="Invalid signature")
    elif provider == "stripe":
        return {"status": "use_stripe_endpoint", "endpoint": "/webhooks/stripe"}

    # Parse JSON for business logic
    import json

    try:
        payload = json.loads(raw_body_str)
    except json.JSONDecodeError:
        raise HTTPException(status_code=400, detail="Invalid JSON payload") from None

    # Route to the correct provider based on URL path, NOT global setting
    try:
        provider_instance: PaymentProvider = get_provider_by_name(provider)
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
        select(OrderPayment).where(OrderPayment.external_id == result.provider_id)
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
            order_result = await db.execute(select(Order).where(Order.id == payment.order_id))
            order = order_result.scalar_one_or_none()
            if order:
                old_order_status = order.status
                if new_status == "approved":
                    order.status = "paid"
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
                    store = None
                    if order.store_id:
                        store = (
                            await db.execute(select(Store).where(Store.id == order.store_id))
                        ).scalar_one_or_none()
                    await emit_commerce_event(
                        db,
                        event="payment.approved",
                        store_id=order.store_id,
                        tenant_id=store.tenant_id if store else None,
                        aggregate_type="payment",
                        aggregate_id=payment.id,
                        payload={"order_id": str(order.id), "provider": provider},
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
