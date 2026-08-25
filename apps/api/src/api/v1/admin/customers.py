"""Admin customer management — list, detail, anonymize from orders table."""

from __future__ import annotations

import hashlib
from datetime import UTC, datetime, timedelta
from decimal import Decimal
from typing import Any
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy import exists, func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import joinedload

from apps.api.src.api.v1.dependencies.auth import require_auth, require_permission, require_store
from apps.api.src.core.database import get_db
from apps.api.src.core.error_messages import error_response
from apps.api.src.infrastructure.db.models import (
    AuditLog,
    Cart,
    CartItem,
    Category,
    CheckoutSession,
    CustomerConsent,
    Order,
    OrderItem,
    Product,
    ProductVariant,
    Store,
    User,
)

router = APIRouter(dependencies=[Depends(require_auth)])


VIP_MIN_SPENT = Decimal("500.00")
SEGMENT_LABELS = {
    "new": "Novos",
    "recurring": "Recorrentes",
    "vip": "VIP por gasto",
    "inactive_30": "Inativos 30 dias",
    "inactive_60": "Inativos 60 dias",
    "inactive_90": "Inativos 90 dias",
    "category": "Comprou categoria",
    "abandoned_cart": "Abandonou carrinho",
    "opt_in_whatsapp": "Opt-in WhatsApp",
}


def _customer_aggregate_subquery(store: Store, search: str | None = None):
    conditions = [Order.store_id == store.id]
    if search:
        like = f"%{search}%"
        conditions.append(
            Order.customer_name.ilike(like)
            | Order.customer_email.ilike(like)
            | Order.customer_phone.ilike(like)
        )

    return (
        select(
            Order.customer_email.label("customer_email"),
            func.max(Order.customer_name).label("customer_name"),
            func.max(Order.customer_phone).label("customer_phone"),
            func.count(Order.id).label("total_orders"),
            func.sum(Order.total).label("total_spent"),
            func.max(Order.created_at).label("last_order_at"),
            func.min(Order.created_at).label("first_order_at"),
        )
        .where(*conditions)
        .group_by(Order.customer_email)
        .subquery()
    )


def _category_customer_email_query(store: Store, category_id: UUID):
    return (
        select(Order.customer_email)
        .join(OrderItem, OrderItem.order_id == Order.id)
        .join(ProductVariant, ProductVariant.id == OrderItem.variant_id)
        .join(Product, Product.id == ProductVariant.product_id)
        .where(
            Order.store_id == store.id,
            Product.store_id == store.id,
            Product.category_id == category_id,
        )
    )


def _abandoned_cart_email_query(store: Store):
    cutoff = datetime.now(UTC) - timedelta(minutes=30)
    return (
        select(CheckoutSession.customer_email)
        .select_from(Cart)
        .join(CheckoutSession, CheckoutSession.cart_id == Cart.id)
        .where(
            Cart.store_id == store.id,
            Cart.updated_at < cutoff,
            exists().where(CartItem.cart_id == Cart.id),
            CheckoutSession.customer_email != "",
            exists().where(
                CustomerConsent.store_id == store.id,
                CustomerConsent.channel == "whatsapp",
                CustomerConsent.opted_in.is_(True),
                CustomerConsent.email == CheckoutSession.customer_email,
            ),
        )
    )


def _apply_segment_filter(query, agg, store: Store, segment: str | None, category_id: str | None):
    if not segment:
        return query

    now = datetime.now(UTC)
    if segment == "new":
        return query.where(agg.c.first_order_at >= now - timedelta(days=30))
    if segment == "recurring":
        return query.where(agg.c.total_orders >= 2)
    if segment == "vip":
        return query.where(agg.c.total_spent >= VIP_MIN_SPENT)
    if segment in {"inactive_30", "inactive_30d"}:
        return query.where(agg.c.last_order_at < now - timedelta(days=30))
    if segment in {"inactive_60", "inactive_60d"}:
        return query.where(agg.c.last_order_at < now - timedelta(days=60))
    if segment in {"inactive_90", "inactive_90d"}:
        return query.where(agg.c.last_order_at < now - timedelta(days=90))
    if segment == "opt_in_whatsapp":
        return query.where(
            exists().where(
                CustomerConsent.store_id == store.id,
                CustomerConsent.channel == "whatsapp",
                CustomerConsent.opted_in.is_(True),
                CustomerConsent.email == agg.c.customer_email,
            )
        )
    if segment == "abandoned_cart":
        return query.where(agg.c.customer_email.in_(_abandoned_cart_email_query(store)))
    if segment == "category":
        if not category_id:
            raise HTTPException(status_code=400, detail="category_id é obrigatório para segmento")
        try:
            category_uuid = UUID(category_id)
        except ValueError as exc:
            raise HTTPException(status_code=400, detail="category_id inválido") from exc
        return query.where(
            agg.c.customer_email.in_(_category_customer_email_query(store, category_uuid))
        )

    raise HTTPException(status_code=400, detail="Segmento de cliente inválido")


async def _count_from_filtered_query(db: AsyncSession, query) -> int:
    count_query = select(func.count()).select_from(query.order_by(None).subquery())
    return int((await db.execute(count_query)).scalar() or 0)


def _customer_row(row) -> dict[str, Any]:
    return {
        "customer_email": row.customer_email,
        "customer_name": row.customer_name,
        "customer_phone": row.customer_phone or "",
        "total_orders": row.total_orders,
        "total_spent": float(row.total_spent or 0),
        "last_order_at": row.last_order_at.isoformat() if row.last_order_at else "",
        "first_order_at": row.first_order_at.isoformat() if row.first_order_at else "",
    }


@router.get("/customers", dependencies=[Depends(require_permission("manage_customers"))])
async def list_customers(
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
    search: str | None = None,
    segment: str | None = None,
    category_id: str | None = None,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    agg = _customer_aggregate_subquery(store, search)
    filtered = _apply_segment_filter(select(agg), agg, store, segment, category_id)
    total = await _count_from_filtered_query(db, filtered)

    rows = (
        await db.execute(
            filtered.order_by(agg.c.last_order_at.desc())
            .offset((page - 1) * per_page)
            .limit(per_page)
        )
    ).all()

    return {
        "data": [_customer_row(row) for row in rows],
        "meta": {"page": page, "per_page": per_page, "total": total},
    }


async def _segment_count(
    db: AsyncSession,
    agg,
    store: Store,
    segment: str,
    category_id: str | None = None,
) -> int:
    filtered = _apply_segment_filter(
        select(agg.c.customer_email), agg, store, segment, category_id
    )
    return await _count_from_filtered_query(db, filtered)


async def _abandoned_cart_count(db: AsyncSession, store: Store) -> int:
    abandoned_emails = _abandoned_cart_email_query(store).distinct().subquery()
    result = await db.execute(select(func.count()).select_from(abandoned_emails))
    return int(result.scalar() or 0)


@router.get("/customers/segments", dependencies=[Depends(require_permission("manage_customers"))])
async def customer_segments(
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    agg = _customer_aggregate_subquery(store)
    segment_keys = [
        "new",
        "recurring",
        "vip",
        "inactive_30",
        "inactive_60",
        "inactive_90",
        "opt_in_whatsapp",
    ]
    segments = [
        {
            "key": key,
            "label": SEGMENT_LABELS[key],
            "count": await _segment_count(db, agg, store, key),
            "href": f"/clientes?segment={key}",
        }
        for key in segment_keys
    ]
    segments.append(
        {
            "key": "abandoned_cart",
            "label": SEGMENT_LABELS["abandoned_cart"],
            "count": await _abandoned_cart_count(db, store),
            "href": "/clientes?segment=abandoned_cart",
        }
    )

    category_rows = (
        await db.execute(
            select(
                Category.id,
                Category.name,
                func.count(func.distinct(Order.customer_email)).label("count"),
            )
            .select_from(Category)
            .join(Product, Product.category_id == Category.id)
            .join(ProductVariant, ProductVariant.product_id == Product.id)
            .join(OrderItem, OrderItem.variant_id == ProductVariant.id)
            .join(Order, Order.id == OrderItem.order_id)
            .where(
                Category.store_id == store.id,
                Product.store_id == store.id,
                Order.store_id == store.id,
            )
            .group_by(Category.id, Category.name)
            .order_by(Category.name)
        )
    ).all()

    return {
        "data": {
            "segments": segments,
            "categories": [
                {
                    "id": str(row.id),
                    "name": row.name,
                    "count": int(row._mapping["count"] or 0),
                    "href": f"/clientes?segment=category&category_id={row.id}",
                }
                for row in category_rows
            ],
            "vip_min_spent": float(VIP_MIN_SPENT),
        }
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
        raise error_response("not_found.customer", 404)

    # Aggregate
    total_spent = sum(float(o.total) for o in orders)
    first_order = orders[-1]
    last_order = orders[0]

    consent = (
        await db.execute(
            select(CustomerConsent)
            .where(
                CustomerConsent.store_id == store.id,
                CustomerConsent.channel == "whatsapp",
                CustomerConsent.email == customer_email.strip().lower(),
            )
            .order_by(CustomerConsent.updated_at.desc())
            .limit(1)
        )
    ).scalar_one_or_none()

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
            "whatsapp_consent": {
                "channel": "whatsapp",
                "opted_in": consent.opted_in,
                "source": consent.source,
                "request_id": consent.request_id,
                "created_at": consent.created_at.isoformat(),
                "updated_at": consent.updated_at.isoformat(),
            }
            if consent
            else None,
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
    current_user: User = Depends(require_auth),
) -> dict[str, Any]:
    # Hash email for anonymous ID
    anon_id = hashlib.sha256(f"{customer_email}:{store.id}".encode()).hexdigest()[:16]

    orders_q = await db.execute(
        select(Order).where(Order.store_id == store.id, Order.customer_email == customer_email)
    )
    orders = orders_q.scalars().all()

    if not orders:
        raise error_response("not_found.customer", 404)

    for order in orders:
        order.customer_name = "Anônimo"
        order.customer_phone = ""

    # Audit
    audit = AuditLog(
        id=uuid4(),
        store_id=store.id,
        user_id=current_user.id,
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
