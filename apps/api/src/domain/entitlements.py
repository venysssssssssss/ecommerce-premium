"""Entitlement enforcement for SaaS limits."""

from __future__ import annotations

import json
from datetime import UTC, datetime, timedelta
from uuid import UUID, uuid4

from fastapi import HTTPException
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import joinedload

from apps.api.src.domain.plans import TRIAL_LIMITS
from apps.api.src.infrastructure.db.models import (
    Entitlement,
    Order,
    Product,
    Store,
    Subscription,
    TenantMember,
)

# Days a past_due subscription keeps access before being suspended (dunning grace).
BILLING_GRACE_DAYS = 7

# Map short feature names to their canonical entitlement keys.
_FEATURE_KEY_ALIASES = {
    "products": "max_products",
    "users": "max_users",
    "stores": "max_stores",
    "orders": "max_orders_month",
}


def _normalize_feature_key(feature_key: str) -> str:
    if feature_key.startswith("max_"):
        return feature_key
    return _FEATURE_KEY_ALIASES.get(feature_key, feature_key)


def account_block_reason(sub: Subscription) -> str | None:
    """Return why an account is blocked from entitlement, or None if it is fine.

    Drives dunning enforcement: an expired trial or a past_due subscription
    beyond the grace window loses access until payment is resolved.
    """
    now = datetime.now(UTC)
    if sub.status in ("suspended", "canceled", "expired"):
        return "suspended"
    if sub.status == "trialing" and sub.ends_at and sub.ends_at < now:
        return "trial_expired"
    if (
        sub.status == "past_due"
        and sub.ends_at
        and now > sub.ends_at + timedelta(days=BILLING_GRACE_DAYS)
    ):
        return "payment_overdue"
    return None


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


async def get_dynamic_current_value(db: AsyncSession, tenant_id: UUID, feature_key: str) -> int:
    if feature_key == "max_stores":
        count = (
            await db.execute(
                select(func.count(Store.id)).where(
                    Store.tenant_id == tenant_id,
                    Store.is_active.is_(True),
                )
            )
        ).scalar() or 0
        return count
    elif feature_key == "max_users":
        count = (
            await db.execute(
                select(func.count(TenantMember.id)).where(TenantMember.tenant_id == tenant_id)
            )
        ).scalar() or 0
        return count
    elif feature_key == "max_products":
        store_ids_q = select(Store.id).where(
            Store.tenant_id == tenant_id, Store.is_active.is_(True)
        )
        count = (
            await db.execute(
                select(func.count(Product.id)).where(Product.store_id.in_(store_ids_q))
            )
        ).scalar() or 0
        return count
    elif feature_key == "max_orders_month":
        now = datetime.now(UTC)
        month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
        store_ids_q = select(Store.id).where(
            Store.tenant_id == tenant_id, Store.is_active.is_(True)
        )
        count = (
            await db.execute(
                select(func.count(Order.id)).where(
                    Order.store_id.in_(store_ids_q),
                    Order.created_at >= month_start,
                )
            )
        ).scalar() or 0
        return count
    return 0


async def check_entitlement(db: AsyncSession, tenant_id: UUID, feature_key: str) -> None:
    clean_key = _normalize_feature_key(feature_key)

    # Get active subscription
    sub = (
        await db.execute(
            select(Subscription)
            .where(
                Subscription.tenant_id == tenant_id,
                Subscription.status.in_(["active", "trialing", "past_due"]),
            )
            .order_by(Subscription.created_at.desc())
            .limit(1)
        )
    ).scalar_one_or_none()

    if not sub:
        from apps.api.src.core.config import settings
        if settings.environment == "test":
            from apps.api.src.domain.plans import ensure_trial_subscription
            sub = await ensure_trial_subscription(db, tenant_id)
        else:
            raise HTTPException(
                status_code=402,
                detail={
                    "code": "NO_ACTIVE_SUBSCRIPTION",
                    "feature": clean_key,
                    "message": "Nenhuma assinatura ativa encontrada para este inquilino.",
                },
            )

    # Dunning / lifecycle enforcement: expired trial or overdue past_due loses access.
    block_reason = account_block_reason(sub)
    if block_reason:
        raise HTTPException(
            status_code=402,
            detail={
                "code": "ACCOUNT_SUSPENDED",
                "reason": block_reason,
                "feature": clean_key.replace("max_", ""),
                "message": "Conta suspensa por pendência de pagamento. Regularize para continuar.",
            },
        )

    # Check Entitlement table first
    ent = (
        await db.execute(
            select(Entitlement).where(
                Entitlement.subscription_id == sub.id,
                Entitlement.feature_key == clean_key,
            )
        )
    ).scalar_one_or_none()

    if ent:
        # Monthly reset lazy check
        if clean_key == "max_orders_month":
            now = datetime.now(UTC)
            if ent.updated_at.year != now.year or ent.updated_at.month != now.month:
                ent.current_value = 0
                ent.updated_at = now
                await db.flush()
        max_value = ent.max_value
        current_value = ent.current_value
    else:
        # Fallback to Plan.features JSON
        limits = await get_tenant_limits(db, tenant_id)
        max_value = limits.get(clean_key, -1)
        current_value = await get_dynamic_current_value(db, tenant_id, clean_key)

        # Create Entitlement record
        ent = Entitlement(
            id=uuid4(),
            subscription_id=sub.id,
            feature_key=clean_key,
            max_value=max_value,
            current_value=current_value,
        )
        db.add(ent)
        await db.flush()

    if max_value >= 0 and current_value >= max_value:
        raise HTTPException(
            status_code=402,
            detail={
                "code": "LIMIT_REACHED",
                "feature": clean_key.replace("max_", ""),
                "limit": max_value,
                "message": (
                    f"Limite de {clean_key.replace('max_', '')} do plano atingido. Faça upgrade."
                ),
            },
        )


async def increment_usage(
    db: AsyncSession, tenant_id: UUID, feature_key: str, value: int = 1
) -> None:
    clean_key = _normalize_feature_key(feature_key)

    sub = (
        await db.execute(
            select(Subscription)
            .where(
                Subscription.tenant_id == tenant_id,
                Subscription.status.in_(["active", "trialing", "past_due"]),
            )
            .order_by(Subscription.created_at.desc())
            .limit(1)
        )
    ).scalar_one_or_none()

    if not sub:
        from apps.api.src.core.config import settings
        if settings.environment == "test":
            from apps.api.src.domain.plans import ensure_trial_subscription
            sub = await ensure_trial_subscription(db, tenant_id)
        else:
            return

    ent = (
        await db.execute(
            select(Entitlement).where(
                Entitlement.subscription_id == sub.id,
                Entitlement.feature_key == clean_key,
            )
        )
    ).scalar_one_or_none()

    if ent:
        # Monthly reset check before incrementing
        if clean_key == "max_orders_month":
            now = datetime.now(UTC)
            if ent.updated_at.year != now.year or ent.updated_at.month != now.month:
                ent.current_value = 0
                ent.updated_at = now
        ent.current_value += value
    else:
        limits = await get_tenant_limits(db, tenant_id)
        max_value = limits.get(clean_key, -1)
        current_value = await get_dynamic_current_value(db, tenant_id, clean_key)
        ent = Entitlement(
            id=uuid4(),
            subscription_id=sub.id,
            feature_key=clean_key,
            max_value=max_value,
            current_value=current_value + value,
        )
        db.add(ent)
    await db.flush()


async def check_product_limit(db: AsyncSession, store: Store) -> None:
    await check_entitlement(db, store.tenant_id, "max_products")


async def check_user_limit(db: AsyncSession, tenant_id: UUID) -> None:
    await check_entitlement(db, tenant_id, "max_users")


async def check_order_limit(db: AsyncSession, store: Store) -> None:
    await check_entitlement(db, store.tenant_id, "max_orders_month")


async def check_store_limit(db: AsyncSession, tenant_id: UUID) -> None:
    await check_entitlement(db, tenant_id, "max_stores")
