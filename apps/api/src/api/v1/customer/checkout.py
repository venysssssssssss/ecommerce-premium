from __future__ import annotations

from decimal import Decimal
from typing import Any
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import joinedload

from apps.api.src.core.database import get_db
from apps.api.src.domain.events.outbox import emit_event
from apps.api.src.infrastructure.db.models import (
    Cart,
    CartItem,
    InventoryLevel,
    Order,
    OrderAddress,
    OrderItem,
    OrderPayment,
    OrderStatusHistory,
)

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
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    result = await db.execute(
        select(Cart)
        .options(joinedload(Cart.items))
        .where(Cart.id == UUID(cart_id))
    )
    cart = result.unique().scalar_one_or_none()
    if not cart:
        raise HTTPException(status_code=404, detail="Cart not found")
    if not cart.items:
        raise HTTPException(status_code=400, detail="Cart is empty")

    # Validate stock for all items
    for item in cart.items:
        stock_result = await db.execute(
            select(InventoryLevel).where(
                InventoryLevel.variant_id == item.variant_id
            )
        )
        stock = stock_result.scalar_one_or_none()
        available = stock.available_quantity if stock else 0
        if item.quantity > available:
            raise HTTPException(
                status_code=409,
                detail=f"Insufficient stock for {item.product_name}. "
                f"Available: {available}, Requested: {item.quantity}",
            )

    return {
        "data": {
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
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    result = await db.execute(
        select(Cart)
        .options(joinedload(Cart.items))
        .where(Cart.id == UUID(cart_id))
    )
    cart = result.unique().scalar_one_or_none()
    if not cart:
        raise HTTPException(status_code=404, detail="Cart not found")
    if not cart.items:
        raise HTTPException(status_code=400, detail="Cart is empty")

    # Generate order number
    order_number = f"THU-{uuid4().hex[:8].upper()}"
    item_count = len(cart.items)  # Capture before DB writes

    # Create order
    order = Order(
        id=uuid4(),
        order_number=order_number,
        customer_id=None,
        customer_name="Guest",
        customer_email="guest@example.com",
        customer_phone="",
        status="pending_payment",
        subtotal=cart.subtotal,
        discount=cart.discount,
        shipping_cost=cart.shipping_cost,
        total=cart.total,
        coupon_code=cart.coupon_code,
        shipping_method=body.method,
    )
    db.add(order)

    # Add order items + reserve stock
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

        # Reserve stock
        stock_result = await db.execute(
            select(InventoryLevel).where(
                InventoryLevel.variant_id == cart_item.variant_id
            )
        )
        stock = stock_result.scalar_one_or_none()
        if stock:
            stock.reserved_quantity += cart_item.quantity
            stock.quantity -= cart_item.quantity

    # Add order address (empty for store pickup)
    address = OrderAddress(
        id=uuid4(),
        order_id=order.id,
        type="shipping",
        street="",
        number="",
        neighborhood="",
        city="",
        state="",
        zip_code="",
        recipient_name="Guest",
        recipient_phone="",
    )
    db.add(address)

    # Add payment
    pix_code = f"pix_{uuid4().hex[:16]}" if body.method == "pix" else ""
    payment = OrderPayment(
        id=uuid4(),
        order_id=order.id,
        method=body.method,
        amount=order.total,
        status="pending",
        pix_code=pix_code,
        pix_qr_code_url="" if body.method != "pix" else f"https://fake-qr/{pix_code}",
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
            "pix_code": pix_code if body.method == "pix" else None,
            "pix_qr_code_url": f"https://fake-qr/{pix_code}" if body.method == "pix" else None,
            "created_at": order.created_at.isoformat(),
        }
    }
