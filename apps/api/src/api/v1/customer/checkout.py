from __future__ import annotations

import json
from datetime import UTC, datetime, timedelta
from decimal import Decimal
from typing import Any
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, Header, HTTPException, Request
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import joinedload

from apps.api.src.api.v1.dependencies.auth import require_public_store
from apps.api.src.core.database import get_db
from apps.api.src.core.logging import get_logger
from apps.api.src.domain.commerce_events import emit_commerce_event
from apps.api.src.domain.customers.consent import upsert_whatsapp_consent
from apps.api.src.domain.events.outbox import emit_event
from apps.api.src.domain.notifications import NotificationEvent
from apps.api.src.infrastructure.db.models import (
    Cart,
    CheckoutSession,
    InventoryLevel,
    Order,
    OrderAddress,
    OrderItem,
    OrderPayment,
    OrderStatusHistory,
    Promotion,
    StockReservation,
    Store,
)
from apps.api.src.infrastructure.payments.base import PaymentResult
from apps.api.src.infrastructure.payments.factory import get_payment_provider

router = APIRouter()
logger = get_logger(__name__)


class CustomerInfo(BaseModel):
    name: str
    email: str
    phone: str
    whatsapp_opt_in: bool = False


class ShippingInfo(BaseModel):
    method: str = "store_pickup"
    street: str = ""
    number: str = ""
    complement: str = ""
    neighborhood: str = ""
    city: str = ""
    state: str = ""
    zip_code: str = ""
    recipient_name: str = ""
    recipient_phone: str = ""


class CheckoutRequest(BaseModel):
    customer: CustomerInfo
    shipping: ShippingInfo


class PaymentRequest(BaseModel):
    method: str = "pix"


def _stock_reservation_expires_at(payment_method: str) -> datetime:
    if payment_method == "boleto":
        return datetime.now(UTC) + timedelta(days=3)
    if payment_method == "pix":
        return datetime.now(UTC) + timedelta(minutes=30)
    return datetime.now(UTC) + timedelta(hours=1)


async def _apply_flash_pix_discount(
    db: AsyncSession,
    *,
    store: Store,
    cart: Cart,
    payment_method: str,
) -> None:
    if payment_method != "pix":
        return

    product_ids = {str(item.product_id) for item in cart.items if item.product_id}
    if not product_ids:
        return

    now = datetime.now(UTC)
    result = await db.execute(
        select(Promotion)
        .where(
            Promotion.store_id == store.id,
            Promotion.type == "flash_pix",
            Promotion.is_active.is_(True),
            Promotion.starts_at <= now,
            Promotion.ends_at > now,
        )
        .order_by(Promotion.priority.desc(), Promotion.ends_at.asc())
    )

    best_discount = Decimal("0")
    best_promo: Promotion | None = None
    for promo in result.scalars().all():
        eligible_ids = {
            value.strip() for value in promo.eligible_product_ids.split(",") if value.strip()
        }
        if not eligible_ids:
            continue
        eligible_total = sum(
            (item.total_price for item in cart.items if str(item.product_id) in eligible_ids),
            Decimal("0"),
        )
        if eligible_total <= 0:
            continue
        discount = (eligible_total * (promo.discount_value / Decimal("100"))).quantize(
            Decimal("0.01")
        )
        if discount > best_discount:
            best_discount = discount
            best_promo = promo

    if best_promo and best_discount > 0:
        cart.discount = best_discount
        cart.coupon_code = best_promo.coupon_code or "PIXRELAMPAGO"
        cart.total = cart.subtotal - cart.discount + cart.shipping_cost
        if cart.total < 0:
            cart.total = Decimal("0")


@router.post("/{cart_id}/start")
async def start_checkout(
    cart_id: str,
    body: CheckoutRequest,
    request: Request,
    store: Store = Depends(require_public_store),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    result = await db.execute(
        select(Cart).options(joinedload(Cart.items)).where(Cart.id == UUID(cart_id))
    )
    cart = result.unique().scalar_one_or_none()
    if not cart or cart.store_id != store.id:
        raise HTTPException(status_code=404, detail="Cart not found")
    if not cart.items:
        raise HTTPException(status_code=400, detail="Cart is empty")

    # Validate stock for all items
    for item in cart.items:
        stock_result = await db.execute(
            select(InventoryLevel).where(InventoryLevel.variant_id == item.variant_id)
        )
        stock = stock_result.scalar_one_or_none()
        available = stock.available_quantity if stock else 0
        if item.quantity > available:
            raise HTTPException(
                status_code=409,
                detail=f"Insufficient stock for {item.product_name}. "
                f"Available: {available}, Requested: {item.quantity}",
            )

    # Persist CheckoutSession with real customer/shipping data
    session = CheckoutSession(
        id=uuid4(),
        cart_id=UUID(cart_id),
        customer_name=body.customer.name,
        customer_email=body.customer.email,
        customer_phone=body.customer.phone,
        shipping_method=body.shipping.method,
        shipping_data=json.dumps(body.shipping.model_dump()),
    )
    db.add(session)
    await upsert_whatsapp_consent(
        db,
        store=store,
        opted_in=body.customer.whatsapp_opt_in,
        source="checkout",
        email=body.customer.email,
        phone=body.customer.phone,
        ip_address=request.client.host if request.client else "",
        request_id=request.headers.get("x-request-id", ""),
    )
    await emit_commerce_event(
        db,
        event="checkout.started",
        store_id=store.id,
        tenant_id=store.tenant_id,
        aggregate_type="checkout_session",
        aggregate_id=session.id,
        payload={
            "cart_id": str(cart.id),
            "total": float(cart.total),
            "item_count": len(cart.items),
        },
    )
    await db.commit()

    return {
        "data": {
            "session_id": str(session.id),
            "cart_id": str(cart.id),
            "subtotal": float(cart.subtotal),
            "discount": float(cart.discount),
            "shipping_cost": float(cart.shipping_cost),
            "total": float(cart.total),
            "items": [
                {
                    "product_name": item.product_name,
                    "variant_name": item.variant_name,
                    "quantity": item.quantity,
                    "unit_price": float(item.unit_price),
                    "total_price": float(item.total_price),
                }
                for item in cart.items
            ],
            "customer": body.customer.model_dump(),
            "shipping": body.shipping.model_dump(),
        }
    }


@router.post("/{cart_id}/complete")
async def complete_checkout(
    cart_id: str,
    body: PaymentRequest,
    idempotency_key: str | None = Header(None, alias="Idempotency-Key"),
    store: Store = Depends(require_public_store),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    # Idempotency check: same store + same key must return the original order payload.
    if idempotency_key:
        existing_order = await db.execute(
            select(Order)
            .options(joinedload(Order.payments))
            .where(Order.idempotency_key == idempotency_key, Order.store_id == store.id)
        )
        existing = existing_order.unique().scalar_one_or_none()
        if existing:
            payment = existing.payments[0] if existing.payments else None
            return {
                "data": {
                    "order_id": str(existing.id),
                    "order_number": existing.order_number,
                    "status": existing.status,
                    "total": float(existing.total),
                    "payment_method": payment.method if payment else body.method,
                    "pix_code": payment.pix_code if payment and payment.pix_code else None,
                    "pix_qr_code_url": payment.pix_qr_code_url
                    if payment and payment.pix_qr_code_url
                    else None,
                    "boleto_url": payment.boleto_url if payment and payment.boleto_url else None,
                    "redirect_url": payment.redirect_url
                    if payment and payment.redirect_url
                    else None,
                    "expires_at": (datetime.now(UTC) + timedelta(minutes=30)).isoformat()
                    if payment and payment.method == "pix"
                    else None,
                    "created_at": existing.created_at.isoformat(),
                    "idempotent": True,
                }
            }

    # Load cart
    result = await db.execute(
        select(Cart).options(joinedload(Cart.items)).where(Cart.id == UUID(cart_id))
    )
    cart = result.unique().scalar_one_or_none()
    if not cart or cart.store_id != store.id:
        raise HTTPException(status_code=404, detail="Cart not found")
    if not cart.items:
        raise HTTPException(status_code=400, detail="Cart is empty")

    # Read CheckoutSession for real customer/shipping data
    session_result = await db.execute(
        select(CheckoutSession)
        .where(CheckoutSession.cart_id == UUID(cart_id))
        .order_by(CheckoutSession.created_at.desc())
    )
    checkout_session = session_result.scalar_one_or_none()

    customer_name = checkout_session.customer_name if checkout_session else "Guest"
    customer_email = checkout_session.customer_email if checkout_session else "guest@example.com"
    customer_phone = checkout_session.customer_phone if checkout_session else ""

    shipping_data: dict[str, Any] = {}
    default_method = checkout_session.shipping_method if checkout_session else "store_pickup"
    if checkout_session and checkout_session.shipping_data:
        try:
            shipping_data = json.loads(checkout_session.shipping_data)
        except (json.JSONDecodeError, TypeError):
            pass

    shipping_method = shipping_data.get("method", default_method)

    from apps.api.src.domain.entitlements import check_order_limit

    await check_order_limit(db, store)
    await _apply_flash_pix_discount(db, store=store, cart=cart, payment_method=body.method)

    # Generate order number
    order_number = f"THU-{uuid4().hex[:8].upper()}"
    item_count = len(cart.items)
    reservation_expires_at = _stock_reservation_expires_at(body.method)

    # Create order with real customer data
    order = Order(
        id=uuid4(),
        order_number=order_number,
        customer_id=None,
        customer_name=customer_name,
        customer_email=customer_email,
        customer_phone=customer_phone,
        status="pending_payment",
        subtotal=cart.subtotal,
        discount=cart.discount,
        shipping_cost=cart.shipping_cost,
        total=cart.total,
        coupon_code=cart.coupon_code,
        shipping_method=shipping_method,
        idempotency_key=idempotency_key or "",
        store_id=cart.store_id,
    )
    db.add(order)

    # Add order items + atomic stock reservation (SELECT FOR UPDATE)
    for cart_item in cart.items:
        order_item = OrderItem(
            id=uuid4(),
            order_id=order.id,
            variant_id=cart_item.variant_id,
            product_name=cart_item.product_name,
            variant_name=cart_item.variant_name,
            sku=cart_item.sku,
            quantity=cart_item.quantity,
            unit_price=cart_item.unit_price,
            total_price=cart_item.total_price,
            image_url=cart_item.image_url,
        )
        db.add(order_item)

        # Atomic stock reservation with lock
        stock_result = await db.execute(
            select(InventoryLevel)
            .where(InventoryLevel.variant_id == cart_item.variant_id)
            .with_for_update()
        )
        stock = stock_result.scalar_one_or_none()
        if stock:
            if stock.available_quantity < cart_item.quantity:
                raise HTTPException(
                    status_code=409,
                    detail=f"Insufficient stock for {cart_item.product_name}",
                )
            stock.reserved_quantity += cart_item.quantity
            db.add(
                StockReservation(
                    id=uuid4(),
                    variant_id=cart_item.variant_id,
                    cart_id=cart.id,
                    order_id=order.id,
                    quantity=cart_item.quantity,
                    expires_at=reservation_expires_at,
                )
            )

    # Add order address from real shipping data
    address = OrderAddress(
        id=uuid4(),
        order_id=order.id,
        type="shipping",
        street=shipping_data.get("street", ""),
        number=shipping_data.get("number", ""),
        complement=shipping_data.get("complement", ""),
        neighborhood=shipping_data.get("neighborhood", ""),
        city=shipping_data.get("city", ""),
        state=shipping_data.get("state", ""),
        zip_code=shipping_data.get("zip_code", ""),
        recipient_name=shipping_data.get("recipient_name", customer_name),
        recipient_phone=shipping_data.get("recipient_phone", customer_phone),
    )
    db.add(address)

    # Use PaymentProvider abstraction via factory. Pickup is offline and must not
    # be sent to Pix/boleto gateways. Card values are normalized for providers.
    is_card = body.method in ("card", "credit_card", "stripe")
    is_pickup_payment = body.method in ("pickup", "pickup_payment")
    provider_method = "card" if is_card else body.method
    if is_pickup_payment:
        payment_provider_name = "offline"
        payment_result = PaymentResult(
            success=True,
            provider_id=f"pickup_{uuid4().hex[:16]}",
            status="pending",
        )
    else:
        provider = get_payment_provider(store, method=provider_method)
        payment_provider_name = provider.provider_name
        payment_result = await provider.create_payment(
            order_id=str(order.id),
            amount=order.total,
            method=provider_method,
            customer={"name": customer_name, "email": customer_email},
        )

    if not payment_result.success:
        logger.warning(
            "payment_provider_failed",
            store_id=str(store.id),
            tenant_id=str(store.tenant_id),
            order_id=str(order.id),
            payment_method=body.method,
            provider_method=provider_method,
            error=payment_result.error or "Payment provider error",
        )
        raise HTTPException(
            status_code=502,
            detail=payment_result.error or "Payment provider error",
        )

    # Normalize provider output per method. Card/Stripe returns the hosted
    # checkout URL in pix_qr_url; treat it as a redirect target.
    expires_at = (
        (datetime.now(UTC) + timedelta(minutes=30)).isoformat()
        if body.method == "pix"
        else None
    )
    pix_code = payment_result.pix_code or "" if body.method == "pix" else ""
    pix_qr_code_url = payment_result.pix_qr_url or "" if body.method == "pix" else ""
    boleto_url = payment_result.boleto_url or "" if body.method == "boleto" else ""
    redirect_url = (payment_result.pix_qr_url or "") if is_card else ""

    # Add payment
    payment = OrderPayment(
        id=uuid4(),
        order_id=order.id,
        method=body.method,
        provider=payment_provider_name,
        amount=order.total,
        status="pending",
        external_id=payment_result.provider_id,
        pix_code=pix_code,
        pix_qr_code_url=pix_qr_code_url,
        boleto_url=boleto_url,
        redirect_url=redirect_url,
    )
    db.add(payment)
    await emit_commerce_event(
        db,
        event="payment.created",
        store_id=store.id,
        tenant_id=store.tenant_id,
        aggregate_type="payment",
        aggregate_id=payment.id,
        payload={
            "order_id": str(order.id),
            "method": body.method,
            "amount": float(order.total),
            "status": payment.status,
        },
    )

    # Add status history
    history = OrderStatusHistory(
        id=uuid4(),
        order_id=order.id,
        old_status="",
        new_status="pending_payment",
        changed_by=None,
        note="Order created via checkout",
    )
    db.add(history)

    # Clear cart
    for item in cart.items:
        await db.delete(item)
    await db.delete(cart)

    # Emit outbox event
    await emit_event(
        session=db,
        aggregate_type="order",
        aggregate_id=str(order.id),
        event_type=NotificationEvent.ORDER_CREATED.value,
        payload={
            "order_id": str(order.id),
            "store_id": str(store.id),
            "order_number": order.order_number,
            "customer_email": order.customer_email,
            "customer_phone": order.customer_phone,
            "total": float(order.total),
            "status": order.status,
            "payment_method": body.method,
            "items_count": item_count,
        },
    )

    from apps.api.src.domain.entitlements import increment_usage
    await increment_usage(db, store.tenant_id, "max_orders_month")

    await db.commit()

    return {
        "data": {
            "order_id": str(order.id),
            "order_number": order.order_number,
            "status": order.status,
            "total": float(order.total),
            "payment_method": body.method,
            "pix_code": pix_code or None,
            "pix_qr_code_url": pix_qr_code_url or None,
            "boleto_url": boleto_url or None,
            "redirect_url": redirect_url or None,
            "expires_at": expires_at,
            "created_at": order.created_at.isoformat(),
        }
    }
