"""Entitlement enforcement for SaaS limits."""

from __future__ import annotations

import json
from uuid import UUID

from fastapi import HTTPException
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import joinedload

from datetime import UTC, datetime

from apps.api.src.domain.plans import TRIAL_LIMITS
from apps.api.src.infrastructure.db.models import Order, Product, Store, Subscription, TenantMember


async def get_tenant_limits(db: AsyncSession, tenant_id: UUID) -> dict[str, int]:
    defaults = {"max_products": 100, "max_users": 3, "max_stores": 1, "max_orders_month": 500}
    sub = (
        await db.execute(
            select(Subscription)
            .options(joinedload(Subscription.plan))
            .where(
                Subscription.tenant_id == tenant_id,
                Subscription.status.in_(["active", "trialing"]),
            )
            .order_by(Subscription.created_at.desc())
            .limit(1)
        )
    ).scalar_one_or_none()
    if sub and sub.plan and sub.plan.features:
        try:
            features = json.loads(sub.plan.features)
            limits = {**defaults, **{k: features[k] for k in defaults if k in features}}
            if sub.status == "trialing":
                limits = {**limits, **TRIAL_LIMITS}
            return limits
        except json.JSONDecodeError:
            pass
    return defaults


async def check_product_limit(db: AsyncSession, store: Store) -> None:
    limits = await get_tenant_limits(db, store.tenant_id)
    count = (
        await db.execute(select(func.count(Product.id)).where(Product.store_id == store.id))
    ).scalar() or 0
    limit = limits["max_products"]
    if limit >= 0 and count >= limit:
        raise HTTPException(
            status_code=402,
            detail={
                "code": "LIMIT_REACHED",
                "feature": "products",
                "limit": limit,
                "message": "Limite de produtos do plano atingido. Faça upgrade.",
            },
        )


async def check_user_limit(db: AsyncSession, tenant_id: UUID) -> None:
    limits = await get_tenant_limits(db, tenant_id)
    count = (
        await db.execute(
            select(func.count(TenantMember.id)).where(TenantMember.tenant_id == tenant_id)
        )
    ).scalar() or 0
    limit = limits["max_users"]
    if limit >= 0 and count >= limit:
        raise HTTPException(
            status_code=402,
            detail={
                "code": "LIMIT_REACHED",
                "feature": "users",
                "limit": limit,
                "message": "Limite de usuários do plano atingido. Faça upgrade.",
            },
        )


async def check_order_limit(db: AsyncSession, store: Store) -> None:
    limits = await get_tenant_limits(db, store.tenant_id)
    limit = limits.get("max_orders_month", 500)
    if limit < 0:
        return
    now = datetime.now(UTC)
    month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    count = (
        await db.execute(
            select(func.count(Order.id)).where(
                Order.store_id == store.id,
                Order.created_at >= month_start,
            )
        )
    ).scalar() or 0
    if count >= limit:
        raise HTTPException(
            status_code=402,
            detail={
                "code": "LIMIT_REACHED",
                "feature": "orders",
                "limit": limit,
                "message": "Limite de pedidos do plano atingido. Faça upgrade.",
            },
        )
