from __future__ import annotations

from typing import Any
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import joinedload

from apps.api.src.api.v1.dependencies.auth import require_auth
from apps.api.src.core.database import get_db
from apps.api.src.infrastructure.db.models import Order, OrderStatusHistory

router = APIRouter(dependencies=[Depends(require_auth)])


class StatusUpdate(BaseModel):
    status: str
    reason: str = ""
    note: str = ""


class NoteCreate(BaseModel):
    content: str


@router.get("/orders")
async def list_orders(
    page: int = 1,
    per_page: int = 20,
    status: str | None = None,
    search: str | None = None,
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    query = (
        select(Order)
        .options(
            joinedload(Order.items),
            joinedload(Order.payments),
            joinedload(Order.status_history),
        )
        .order_by(Order.created_at.desc())
    )

    if status:
        query = query.where(Order.status == status)
    if search:
        query = query.where(
            Order.order_number.ilike(f"%{search}%")
            | Order.customer_name.ilike(f"%{search}%")
            | Order.customer_email.ilike(f"%{search}%")
            | Order.customer_phone.ilike(f"%{search}%")
        )

    from sqlalchemy import func
    count_query = select(func.count()).select_from(Order)
    if status:
        count_query = count_query.where(Order.status == status)
    total = (await db.execute(count_query)).scalar() or 0

    offset = (page - 1) * per_page
    result = await db.execute(query.offset(offset).limit(per_page))
    orders = result.unique().scalars().all()

    return {
        "data": [
            {
                "id": str(o.id),
                "order_number": o.order_number,
                "customer_name": o.customer_name,
                "customer_email": o.customer_email,
                "customer_phone": o.customer_phone,
                "status": o.status,
                "total": float(o.total),
                "shipping_method": o.shipping_method,
                "item_count": sum(i.quantity for i in o.items),
                "created_at": o.created_at.isoformat(),
            }
            for o in orders
        ],
        "meta": {"page": page, "per_page": per_page, "total": total},
    }


@router.get("/orders/{order_id}")
async def get_order(
    order_id: str,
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
        .where(Order.id == UUID(order_id))
    )
    order = result.unique().scalar_one_or_none()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    return {
        "data": {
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
            "addresses": [
                {
                    "id": str(a.id),
                    "type": a.type,
                    "street": a.street,
                    "neighborhood": a.neighborhood,
                    "city": a.city,
                    "state": a.state,
                    "zip_code": a.zip_code,
                    "recipient_name": a.recipient_name,
                    "recipient_phone": a.recipient_phone,
                }
                for a in order.addresses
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
    }


@router.patch("/orders/{order_id}/status")
async def update_order_status(
    order_id: str,
    body: StatusUpdate,
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    result = await db.execute(
        select(Order).where(Order.id == UUID(order_id))
    )
    order = result.scalar_one_or_none()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    old_status = order.status
    order.status = body.status

    history = OrderStatusHistory(
        order_id=order.id,
        old_status=old_status,
        new_status=body.status,
        reason=body.reason,
        note=body.note,
    )
    db.add(history)
    await db.commit()

    return {
        "data": {
            "id": str(order.id),
            "order_number": order.order_number,
            "old_status": old_status,
            "new_status": body.status,
            "updated": True,
        }
    }


@router.post("/orders/{order_id}/notes")
async def add_note(
    order_id: str,
    body: NoteCreate,
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    result = await db.execute(
        select(Order).where(Order.id == UUID(order_id))
    )
    order = result.scalar_one_or_none()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    order.notes = (
        order.notes + "\n" + body.content
        if order.notes
        else body.content
    )
    await db.commit()

    return {"data": {"id": str(order.id), "note_added": True}}
