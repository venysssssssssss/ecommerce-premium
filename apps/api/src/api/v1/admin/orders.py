from __future__ import annotations

from datetime import UTC, datetime
from typing import Any
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, Header
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import joinedload

from apps.api.src.api.v1.dependencies.auth import require_auth, require_permission, require_store
from apps.api.src.core.database import get_db
from apps.api.src.core.error_messages import error_response
from apps.api.src.core.idempotency import check_idempotency, store_idempotency
from apps.api.src.domain.events.outbox import emit_event
from apps.api.src.domain.notifications import NotificationEvent
from apps.api.src.infrastructure.db.models import (
    AuditLog,
    Order,
    OrderAddress,
    OrderItem,
    OrderPayment,
    OrderStatusHistory,
    Product,
    ProductVariant,
    Store,
)

router = APIRouter(dependencies=[Depends(require_auth)])


class StatusUpdate(BaseModel):
    status: str
    reason: str = ""
    note: str = ""


class NoteCreate(BaseModel):
    content: str


@router.get("/orders", dependencies=[Depends(require_permission("manage_orders"))])
async def list_orders(
    page: int = 1,
    per_page: int = 20,
    status: str | None = None,
    search: str | None = None,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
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

    count_query = select(func.count()).select_from(Order).where(Order.store_id == store.id)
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


@router.get("/orders/{order_id}", dependencies=[Depends(require_permission("manage_orders"))])
async def get_order(
    order_id: str,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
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
        raise error_response("not_found.order", 404)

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


@router.patch(
    "/orders/{order_id}/status", dependencies=[Depends(require_permission("manage_orders"))]
)
async def update_order_status(
    order_id: str,
    body: StatusUpdate,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    result = await db.execute(
        select(Order).where(Order.id == UUID(order_id), Order.store_id == store.id)
    )
    order = result.scalar_one_or_none()
    if not order:
        raise error_response("not_found.order", 404)

    old_status = order.status
    order.status = body.status

    # Trigger refund if order was paid and is now canceled
    if body.status == "canceled" and old_status in ("paid", "confirmed", "shipped", "delivered"):
        payment_res = await db.execute(
            select(OrderPayment).where(
                OrderPayment.order_id == order.id,
                OrderPayment.status == "approved",
            )
        )
        payments = payment_res.scalars().all()
        for p in payments:
            try:
                from apps.api.src.infrastructure.payments.factory import get_payment_provider
                method = "card" if p.method in ("card", "credit_card", "stripe") else p.method
                provider = get_payment_provider(store, method=method)
                if p.external_id:
                    refund_ok = await provider.refund_payment(p.external_id, p.amount)
                    if refund_ok:
                        p.status = "refunded"
            except Exception:
                pass

    history = OrderStatusHistory(
        order_id=order.id,
        old_status=old_status,
        new_status=body.status,
        reason=body.reason,
        note=body.note,
    )
    db.add(history)

    # Notify the customer on shipping/cancellation transitions.
    if old_status != body.status and body.status in ("shipped", "canceled"):
        base_payload = {
            "order_id": str(order.id),
            "order_number": order.order_number,
            "customer_name": order.customer_name,
            "customer_email": order.customer_email,
            "customer_phone": order.customer_phone,
            "total": float(order.total),
        }
        if body.status == "shipped":
            event_type = NotificationEvent.ORDER_SHIPPED.value
            base_payload["tracking_code"] = order.tracking_code or ""
        else:
            event_type = NotificationEvent.ORDER_CANCELED.value
            base_payload["cancel_reason"] = body.reason or body.note or "—"
        await emit_event(
            session=db,
            aggregate_type="order",
            aggregate_id=str(order.id),
            event_type=event_type,
            payload=base_payload,
        )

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


@router.post(
    "/orders/{order_id}/notes", dependencies=[Depends(require_permission("manage_orders"))]
)
async def add_note(
    order_id: str,
    body: NoteCreate,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    result = await db.execute(
        select(Order).where(Order.id == UUID(order_id), Order.store_id == store.id)
    )
    order = result.scalar_one_or_none()
    if not order:
        raise error_response("not_found.order", 404)

    order.notes = order.notes + "\n" + body.content if order.notes else body.content
    await db.commit()

    return {"data": {"id": str(order.id), "note_added": True}}


class AdminOrderItem(BaseModel):
    variant_id: str
    quantity: int = 1


class AdminOrderCreate(BaseModel):
    customer_name: str
    customer_email: str
    customer_phone: str = ""
    items: list[AdminOrderItem]
    shipping_method: str = "delivery"
    street: str = ""
    number: str = ""
    neighborhood: str = ""
    city: str = ""
    state: str = ""
    zip_code: str = ""
    payment_method: str = "pix"
    notes: str = ""


@router.post("/orders/create", dependencies=[Depends(require_permission("manage_orders"))])
async def create_order(
    body: AdminOrderCreate,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
    idempotency_key: str | None = Header(None, alias="Idempotency-Key"),
) -> dict[str, Any]:
    from apps.api.src.domain.entitlements import check_order_limit

    # Idempotency check
    if idempotency_key:
        cached = await check_idempotency(db, idempotency_key)
        if cached is not None:
            return cached

    await check_order_limit(db, store)

    import random
    import string

    order_id = uuid4()
    order_number = "".join(random.choices(string.ascii_uppercase + string.digits, k=10))
    subtotal = 0.0

    items = []
    for item_body in body.items:
        variant = (
            await db.execute(
                select(ProductVariant)
                .join(Product)
                .where(
                    ProductVariant.id == UUID(item_body.variant_id),
                    Product.store_id == store.id,
                )
            )
        ).scalar_one_or_none()
        if not variant:
            raise error_response("not_found.variant", 404)

        unit_price = float(variant.price)
        total_price = unit_price * item_body.quantity
        subtotal += total_price

        item = OrderItem(
            id=uuid4(),
            order_id=order_id,
            product_name=variant.name,
            variant_name=variant.name,
            sku=variant.sku,
            quantity=item_body.quantity,
            unit_price=unit_price,
            total_price=total_price,
        )
        items.append(item)

    order = Order(
        id=order_id,
        store_id=store.id,
        order_number=order_number,
        customer_name=body.customer_name,
        customer_email=body.customer_email,
        customer_phone=body.customer_phone,
        status="confirmed",
        subtotal=subtotal,
        total=subtotal,
        shipping_method=body.shipping_method,
        notes=body.notes,
    )
    db.add(order)
    for item in items:
        db.add(item)

    # Address
    if body.street:
        address = OrderAddress(
            id=uuid4(),
            order_id=order_id,
            type="shipping",
            street=body.street,
            number=body.number,
            neighborhood=body.neighborhood,
            city=body.city,
            state=body.state,
            zip_code=body.zip_code,
            recipient_name=body.customer_name,
            recipient_phone=body.customer_phone,
        )
        db.add(address)

    # Payment
    payment = OrderPayment(
        id=uuid4(),
        order_id=order_id,
        method=body.payment_method,
        amount=subtotal,
        status="pending",
    )
    db.add(payment)

    # Status history
    history = OrderStatusHistory(
        order_id=order_id,
        old_status="",
        new_status="confirmed",
        note="Created by admin",
    )
    db.add(history)

    # Audit log
    db.add(
        AuditLog(
            store_id=store.id,
            user_id=None,
            action="order.created",
            entity_type="order",
            entity_id=str(order_id),
            details={
                "order_number": order_number,
                "customer_name": body.customer_name,
                "total": subtotal,
                "status": "confirmed",
            },
            created_at=datetime.now(UTC),
        )
    )

    from apps.api.src.domain.entitlements import increment_usage
    await increment_usage(db, store.tenant_id, "max_orders_month")

    await db.commit()

    result = {
        "data": {
            "id": str(order_id),
            "order_number": order_number,
            "status": "confirmed",
            "total": subtotal,
            "item_count": len(items),
        }
    }

    # Store idempotency response
    if idempotency_key:
        await store_idempotency(db, idempotency_key, result)
        await db.commit()

    return result
