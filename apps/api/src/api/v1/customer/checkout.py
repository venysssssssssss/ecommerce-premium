from __future__ import annotations

import json
from typing import Any
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, Header, HTTPException
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import joinedload

from apps.api.src.api.v1.dependencies.auth import require_public_store
from apps.api.src.core.database import get_db
from apps.api.src.domain.events.outbox import emit_event
from apps.api.src.infrastructure.db.models import (
    Cart,
    CheckoutSession,
    InventoryLevel,
    Order,
    OrderAddress,
    OrderItem,
    OrderPayment,
    OrderStatusHistory,
    Store,
)
from apps.api.src.infrastructure.payments.factory import get_payment_provider

router = APIRouter()


class CustomerInfo(BaseModel):
    name: str
    email: str
    phone: str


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


@router.post("/{cart_id}/start")
async def start_checkout(
    cart_id: str,
    body: CheckoutRequest,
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
    # Idempotency check
    if idempotency_key:
        existing_order = await db.execute(
            select(Order).where(Order.idempotency_key == idempotency_key)
        )
        existing = existing_order.scalar_one_or_none()
        if existing:
            return {
                "data": {
                    "order_id": str(existing.id),
                    "order_number": existing.order_number,
                    "status": existing.status,
                    "total": float(existing.total),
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
    if checkout_session and checkout_session.shipping_data:
        try:
            shipping_data = json.loads(checkout_session.shipping_data)
        except (json.JSONDecodeError, TypeError):
            pass

        default_method = checkout_session.shipping_method if checkout_session else "store_pickup"
    shipping_method = shipping_data.get("method", default_method)

    # Generate order number
    order_number = f"THU-{uuid4().hex[:8].upper()}"
    item_count = len(cart.items)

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

    # Use PaymentProvider abstraction via factory
    provider = get_payment_provider(store)
    payment_result = await provider.create_payment(
        order_id=str(order.id),
        amount=order.total,
        method=body.method,
        customer={"name": customer_name, "email": customer_email},
    )

    # Normalize provider output per method. Card/Stripe returns the hosted
    # checkout URL in pix_qr_url; treat it as a redirect target.
    is_card = body.method in ("card", "credit_card", "stripe")
    pix_code = payment_result.pix_code or "" if body.method == "pix" else ""
    pix_qr_code_url = payment_result.pix_qr_url or "" if body.method == "pix" else ""
    boleto_url = payment_result.boleto_url or ""
    redirect_url = (payment_result.pix_qr_url or "") if is_card else ""

    # Add payment
    payment = OrderPayment(
        id=uuid4(),
        order_id=order.id,
        method=body.method,
        amount=order.total,
        status="pending",
        external_id=payment_result.provider_id,
        pix_code=pix_code,
        pix_qr_code_url=pix_qr_code_url,
        boleto_url=boleto_url,
        redirect_url=redirect_url,
    )
    db.add(payment)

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
        event_type="OrderCreated",
        payload={
            "order_id": str(order.id),
            "order_number": order.order_number,
            "customer_email": order.customer_email,
            "customer_phone": order.customer_phone,
            "total": float(order.total),
            "status": order.status,
            "payment_method": body.method,
            "items_count": item_count,
        },
    )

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
            "created_at": order.created_at.isoformat(),
        }
    }
