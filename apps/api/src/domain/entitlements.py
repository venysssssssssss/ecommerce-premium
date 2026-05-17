"""Entitlement enforcement for SaaS limits."""

from __future__ import annotations

import json
from uuid import UUID

from fastapi import HTTPException
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import joinedload

from apps.api.src.infrastructure.db.models import Product, Store, Subscription, TenantMember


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
            return {**defaults, **{k: features[k] for k in defaults if k in features}}
        except json.JSONDecodeError:
            pass
    return defaults


async def check_product_limit(db: AsyncSession, store: Store) -> None:
    limits = await get_tenant_limits(db, store.tenant_id)
    count = (
        await db.execute(select(func.count(Product.id)).where(Product.store_id == store.id))
    ).scalar() or 0
    if count >= limits["max_products"]:
        raise HTTPException(
            status_code=402,
            detail={
                "code": "LIMIT_REACHED",
                "feature": "products",
                "limit": limits["max_products"],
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
    if count >= limits["max_users"]:
        raise HTTPException(
            status_code=402,
            detail={
                "code": "LIMIT_REACHED",
                "feature": "users",
                "limit": limits["max_users"],
                "message": "Limite de usuários do plano atingido. Faça upgrade.",
            },
        )
