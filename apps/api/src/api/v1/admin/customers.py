"""Admin customer management — list, detail, anonymize from orders table."""

from __future__ import annotations

import hashlib
from typing import Any
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import joinedload

from apps.api.src.api.v1.dependencies.auth import require_auth, require_permission, require_store
from apps.api.src.core.database import get_db
from apps.api.src.infrastructure.db.models import AuditLog, Order, Store

router = APIRouter(dependencies=[Depends(require_auth)])


@router.get("/customers", dependencies=[Depends(require_permission("manage_customers"))])
async def list_customers(
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
    search: str | None = None,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    # Aggregate customers from orders grouped by email
    base_where = Order.store_id == store.id
    if search:
        base_where = base_where & (
            Order.customer_name.ilike(f"%{search}%")
            | Order.customer_email.ilike(f"%{search}%")
            | Order.customer_phone.ilike(f"%{search}%")
        )

    # Count unique emails
    count_q = select(func.count(func.distinct(Order.customer_email))).where(base_where)
    total = (await db.execute(count_q)).scalar() or 0

    # Subquery: per-email aggregates
    agg_q = (
        select(
            Order.customer_email,
            func.max(Order.customer_name).label("customer_name"),
            func.max(Order.customer_phone).label("customer_phone"),
            func.count(Order.id).label("total_orders"),
            func.sum(Order.total).label("total_spent"),
            func.max(Order.created_at).label("last_order_at"),
            func.min(Order.created_at).label("first_order_at"),
        )
        .where(base_where)
        .group_by(Order.customer_email)
        .order_by(func.max(Order.created_at).desc())
        .offset((page - 1) * per_page)
        .limit(per_page)
    )
    rows = (await db.execute(agg_q)).all()

    return {
        "data": [
            {
                "customer_email": row.customer_email,
                "customer_name": row.customer_name,
                "customer_phone": row.customer_phone or "",
                "total_orders": row.total_orders,
                "total_spent": float(row.total_spent or 0),
                "last_order_at": row.last_order_at.isoformat() if row.last_order_at else "",
                "first_order_at": row.first_order_at.isoformat() if row.first_order_at else "",
            }
            for row in rows
        ],
        "meta": {"page": page, "per_page": per_page, "total": total},
    }


@router.get(
    "/customers/{customer_email:path}",
    dependencies=[Depends(require_permission("manage_customers"))],
)
async def get_customer(
    customer_email: str,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    orders_q = await db.execute(
        select(Order)
        .options(
            joinedload(Order.items),
            joinedload(Order.addresses),
            joinedload(Order.status_history),
        )
        .where(Order.store_id == store.id, Order.customer_email == customer_email)
        .order_by(Order.created_at.desc())
    )
    orders = orders_q.unique().scalars().all()

    if not orders:
        raise HTTPException(status_code=404, detail="Customer not found")

    # Aggregate
    total_spent = sum(float(o.total) for o in orders)
    first_order = orders[-1]
    last_order = orders[0]

    # Deduplicate addresses
    addr_map: dict[str, dict] = {}
    for o in orders:
        for a in o.addresses:
            key = f"{a.street}|{a.number}|{a.neighborhood}|{a.city}|{a.state}|{a.zip_code}"
            if key not in addr_map:
                addr_map[key] = {
                    "id": str(a.id),
                    "street": a.street,
                    "number": a.number,
                    "neighborhood": a.neighborhood,
                    "city": a.city,
                    "state": a.state,
                    "zip_code": a.zip_code,
                    "recipient_name": a.recipient_name,
                    "recipient_phone": a.recipient_phone,
                }

    return {
        "data": {
            "customer_name": first_order.customer_name,
            "customer_email": customer_email,
            "customer_phone": first_order.customer_phone or "",
            "total_orders": len(orders),
            "total_spent": total_spent,
            "first_order_at": first_order.created_at.isoformat(),
            "last_order_at": last_order.created_at.isoformat(),
            "addresses": list(addr_map.values()),
            "orders": [
                {
                    "id": str(o.id),
                    "order_number": o.order_number,
                    "status": o.status,
                    "total": float(o.total),
                    "item_count": sum(i.quantity for i in o.items),
                    "created_at": o.created_at.isoformat(),
                }
                for o in orders
            ],
        }
    }


class AnonymizeBody(BaseModel):
    reason: str = "LGPD request"


@router.post(
    "/customers/{customer_email:path}/anonymize",
    dependencies=[Depends(require_permission("manage_customers"))],
)
async def anonymize_customer(
    customer_email: str,
    body: AnonymizeBody,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    # Hash email for anonymous ID
    anon_id = hashlib.sha256(f"{customer_email}:{store.id}".encode()).hexdigest()[:16]

    orders_q = await db.execute(
        select(Order).where(Order.store_id == store.id, Order.customer_email == customer_email)
    )
    orders = orders_q.scalars().all()

    if not orders:
        raise HTTPException(status_code=404, detail="Customer not found")

    for order in orders:
        order.customer_name = "Anônimo"
        order.customer_phone = ""

    # Audit
    audit = AuditLog(
        id=uuid4(),
        store_id=store.id,
        user_id=None,
        action="anonymize_customer",
        entity_type="customer",
        entity_id=customer_email,
        details={"reason": body.reason, "orders_affected": len(orders), "anon_id": anon_id},
    )
    db.add(audit)
    await db.commit()

    return {
        "data": {
            "anonymized": True,
            "orders_affected": len(orders),
            "anon_id": anon_id,
        }
    }
