from __future__ import annotations

from typing import Any
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import joinedload

from apps.api.src.api.v1.dependencies.auth import require_public_store
from apps.api.src.core.database import get_db
from apps.api.src.infrastructure.db.models import Order, Store

router = APIRouter()


@router.get("")
async def list_orders(
    email: str = Query(None),
    phone: str = Query(None),
    order_number: str = Query(None),
    store: Store = Depends(require_public_store),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    query = (
        select(Order)
        .options(
            joinedload(Order.items),
            joinedload(Order.payments),
            joinedload(Order.status_history),
        )
        .where(Order.store_id == store.id)
        .order_by(Order.created_at.desc())
    )

    if order_number:
        result = await db.execute(query.where(Order.order_number == order_number).limit(1))
        orders = result.unique().scalars().all()
    elif email:
        result = await db.execute(query.where(Order.customer_email == email))
        orders = result.unique().scalars().all()
    elif phone:
        result = await db.execute(query.where(Order.customer_phone == phone))
        orders = result.unique().scalars().all()
    else:
        result = await db.execute(query.limit(20))
        orders = result.unique().scalars().all()

    return {"data": [_order_to_dict(o) for o in orders]}


@router.get("/{order_id}")
async def get_order(
    order_id: str,
    store: Store = Depends(require_public_store),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    result = await db.execute(
        select(Order)
        .options(
            joinedload(Order.items),
            joinedload(Order.addresses),
            joinedload(Order.payments),
            joinedload(Order.status_history),
        )
        .where(Order.id == UUID(order_id), Order.store_id == store.id)
    )
    order = result.unique().scalar_one_or_none()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    return {"data": _order_to_dict(order)}


def _order_to_dict(order: Order) -> dict[str, Any]:
    return {
        "id": str(order.id),
        "order_number": order.order_number,
        "customer_name": order.customer_name,
        "customer_email": order.customer_email,
        "customer_phone": order.customer_phone,
        "status": order.status,
        "subtotal": float(order.subtotal),
        "discount": float(order.discount),
        "shipping_cost": float(order.shipping_cost),
        "total": float(order.total),
        "coupon_code": order.coupon_code or None,
        "shipping_method": order.shipping_method,
        "tracking_code": order.tracking_code or None,
        "notes": order.notes or None,
        "items": [
            {
                "id": str(item.id),
                "product_name": item.product_name,
                "variant_name": item.variant_name,
                "sku": item.sku,
                "quantity": item.quantity,
                "unit_price": float(item.unit_price),
                "total_price": float(item.total_price),
                "image_url": item.image_url,
            }
            for item in order.items
        ],
        "payments": [
            {
                "id": str(p.id),
                "method": p.method,
                "amount": float(p.amount),
                "status": p.status,
                "pix_code": p.pix_code or None,
                "paid_at": p.paid_at.isoformat() if p.paid_at else None,
            }
            for p in order.payments
        ],
        "status_history": [
            {
                "id": str(h.id),
                "old_status": h.old_status,
                "new_status": h.new_status,
                "note": h.note or "",
                "created_at": h.created_at.isoformat(),
            }
            for h in order.status_history
        ],
        "created_at": order.created_at.isoformat(),
        "updated_at": order.updated_at.isoformat(),
    }
