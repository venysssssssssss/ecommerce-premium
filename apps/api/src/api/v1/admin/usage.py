"""Store usage stats — counts vs plan limits."""

from __future__ import annotations

import json
from typing import Any

from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from apps.api.src.api.v1.dependencies.auth import require_auth, require_store
from apps.api.src.core.database import get_db
from sqlalchemy.orm import joinedload

from apps.api.src.domain.plans import TRIAL_LIMITS
from apps.api.src.infrastructure.db.models import Order, Product, Store, Subscription, Tenant

router = APIRouter(dependencies=[Depends(require_auth)])


@router.get("/usage")
async def get_usage(
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    # Count products
    products_count = (
        await db.execute(select(func.count(Product.id)).where(Product.store_id == store.id))
    ).scalar() or 0

    # Count orders (this month)
    from datetime import UTC, datetime

    now = datetime.now(UTC)
    month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    orders_count = (
        await db.execute(
            select(func.count(Order.id)).where(
                Order.store_id == store.id,
                Order.created_at >= month_start,
            )
        )
    ).scalar() or 0

    # Get plan limits from subscription
    limits: dict[str, int] = {}
    subscription = (
        await db.execute(
            select(Subscription)
            .options(joinedload(Subscription.plan))
            .join(Tenant)
            .where(
                Tenant.id == store.tenant_id,
                Subscription.status.in_(["active", "trialing"]),
            )
        )
    ).scalar_one_or_none()

    if subscription and subscription.plan:
        try:
            plan_features = (
                json.loads(subscription.plan.features) if subscription.plan.features else {}
            )
        except json.JSONDecodeError:
            plan_features = {}
        limits = {
            "max_products": plan_features.get("max_products", 0),
            "max_stores": plan_features.get("max_stores", 1),
            "max_users": plan_features.get("max_users", 3),
            "max_orders_month": plan_features.get("max_orders_month", 0),
        }
        if subscription.status == "trialing":
            limits = {**limits, **TRIAL_LIMITS}

    return {
        "data": {
            "products": products_count,
            "orders_this_month": orders_count,
            "limits": limits,
            "plan_name": subscription.plan.name if subscription and subscription.plan else "none",
        }
    }
