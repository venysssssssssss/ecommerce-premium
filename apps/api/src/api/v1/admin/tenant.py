"""Tenant info for SaaS admin panel."""

from __future__ import annotations

import json
from typing import Any

from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import joinedload, selectinload

from apps.api.src.api.v1.dependencies.auth import require_auth
from apps.api.src.api.v1.dependencies.tenant import get_effective_role, require_store_access
from apps.api.src.core.database import get_db
from apps.api.src.domain.plans import TRIAL_LIMITS, ensure_default_plans
from apps.api.src.infrastructure.db.models import (
    Order,
    Product,
    Store,
    Subscription,
    Tenant,
    TenantMember,
    User,
)

router = APIRouter(dependencies=[Depends(require_auth)])


@router.get("/tenant")
async def get_tenant_info(
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store_access),
    current_user: User = Depends(require_auth),
) -> dict[str, Any]:
    await ensure_default_plans(db)
    tenant = (await db.execute(select(Tenant).where(Tenant.id == store.tenant_id))).scalar_one()

    subscription = (
        await db.execute(
            select(Subscription)
            .options(joinedload(Subscription.plan))
            .where(
                Subscription.tenant_id == tenant.id,
                Subscription.status.in_(["active", "trialing", "past_due"]),
            )
            .order_by(Subscription.created_at.desc())
            .limit(1)
        )
    ).scalar_one_or_none()

    plan_name = "Starter"
    plan_slug = "starter"
    features: dict[str, Any] = {}
    limits: dict[str, int] = {
        "max_products": 100,
        "max_stores": 1,
        "max_users": 3,
        "max_orders_month": 500,
    }

    if subscription and subscription.plan:
        plan_name = subscription.plan.name
        plan_slug = subscription.plan.slug
        try:
            features = json.loads(subscription.plan.features) if subscription.plan.features else {}
            limits = {
                "max_products": features.get("max_products", 100),
                "max_stores": features.get("max_stores", 1),
                "max_users": features.get("max_users", 3),
                "max_orders_month": features.get("max_orders_month", 500),
            }
        except json.JSONDecodeError:
            pass

    if subscription and subscription.status == "trialing":
        limits = {**limits, **TRIAL_LIMITS}
        features = {**features, **TRIAL_LIMITS}

    products_count = (
        await db.execute(select(func.count(Product.id)).where(Product.store_id == store.id))
    ).scalar() or 0

    from datetime import UTC, datetime

    month_start = datetime.now(UTC).replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    orders_count = (
        await db.execute(
            select(func.count(Order.id)).where(
                Order.store_id == store.id,
                Order.created_at >= month_start,
            )
        )
    ).scalar() or 0

    members_count = (
        await db.execute(
            select(func.count(TenantMember.id)).where(TenantMember.tenant_id == tenant.id)
        )
    ).scalar() or 0

    stores_count = (
        await db.execute(
            select(func.count(Store.id)).where(
                Store.tenant_id == tenant.id,
                Store.is_active.is_(True),
            )
        )
    ).scalar() or 0

    effective_role = await get_effective_role(current_user, store, db)

    return {
        "data": {
            "id": str(tenant.id),
            "name": tenant.name,
            "slug": tenant.slug,
            "plan": plan_name,
            "plan_slug": plan_slug,
            "subscription_status": subscription.status if subscription else "none",
            "subscription_ends_at": (
                subscription.ends_at.isoformat() if subscription and subscription.ends_at else None
            ),
            "features": features,
            "role": effective_role,
            "usage": {
                "products": products_count,
                "orders_this_month": orders_count,
                "users": members_count,
                "stores": stores_count,
            },
            "limits": limits,
        }
    }
