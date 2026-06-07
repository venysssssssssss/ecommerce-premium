"""Store usage stats — counts vs plan limits."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import joinedload

from apps.api.src.api.v1.dependencies.auth import require_auth, require_store
from apps.api.src.core.database import get_db
from apps.api.src.infrastructure.db.models import Store, Subscription, Tenant

router = APIRouter(dependencies=[Depends(require_auth)])


@router.get("/usage")
async def get_usage(
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    """Return tenant-wide usage counts vs plan limits."""
    from apps.api.src.domain.entitlements import get_dynamic_current_value, get_tenant_limits

    tenant_id = store.tenant_id
    limits = await get_tenant_limits(db, tenant_id)

    products_usage = await get_dynamic_current_value(db, tenant_id, "max_products")
    orders_usage = await get_dynamic_current_value(db, tenant_id, "max_orders_month")
    users_usage = await get_dynamic_current_value(db, tenant_id, "max_users")
    stores_usage = await get_dynamic_current_value(db, tenant_id, "max_stores")

    subscription = (
        await db.execute(
            select(Subscription)
            .options(joinedload(Subscription.plan))
            .join(Tenant)
            .where(
                Tenant.id == tenant_id,
                Subscription.status.in_(["active", "trialing"]),
            )
            .order_by(Subscription.created_at.desc())
            .limit(1)
        )
    ).scalar_one_or_none()

    return {
        "data": {
            "products": products_usage,
            "orders_this_month": orders_usage,
            "users": users_usage,
            "stores": stores_usage,
            "limits": limits,
            "plan_name": subscription.plan.name if subscription and subscription.plan else "none",
        }
    }
