from __future__ import annotations

import json
from datetime import UTC, datetime, timedelta
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from apps.api.src.infrastructure.db.models import Plan, Subscription

TRIAL_DAYS = 20
TRIAL_LIMITS = {
    "max_products": 50,
    "max_orders_month": 50,
    "max_stores": 1,
}

DEFAULT_PLAN_DEFINITIONS = [
    {
        "name": "Starter",
        "slug": "starter",
        "price_monthly": 8900,
        "price_yearly": 89000,
        "description": "Comece com KPIs essenciais e operação enxuta.",
        "features": {
            "max_products": 300,
            "max_stores": 1,
            "max_users": 3,
            "max_orders_month": 500,
            "transaction_fee_pct": 2,
            "data_basic": True,
            "data_cohort": False,
            "abc_curve": False,
            "export": False,
            "api": False,
            "multi_brand": False,
            "whatsapp": True,
            "coupons": True,
        },
    },
    {
        "name": "Growth",
        "slug": "growth",
        "price_monthly": 24900,
        "price_yearly": 249000,
        "description": "Plano recomendado: funil, cohort, ABC e insights automáticos.",
        "features": {
            "max_products": 3000,
            "max_stores": 3,
            "max_users": 10,
            "max_orders_month": 5000,
            "transaction_fee_pct": 1,
            "data_basic": True,
            "data_cohort": True,
            "abc_curve": True,
            "export": False,
            "api": False,
            "multi_brand": True,
            "whatsapp": True,
            "coupons": True,
        },
    },
    {
        "name": "Scale",
        "slug": "scale",
        "price_monthly": 59900,
        "price_yearly": 599000,
        "description": "Escala com export, relatórios avançados e API.",
        "features": {
            "max_products": -1,
            "max_stores": 10,
            "max_users": -1,
            "max_orders_month": -1,
            "transaction_fee_pct": 0.5,
            "data_basic": True,
            "data_cohort": True,
            "abc_curve": True,
            "export": True,
            "api": True,
            "multi_brand": True,
            "whatsapp": True,
            "coupons": True,
        },
    },
]


def plan_payload(definition: dict) -> dict:
    return {
        "name": definition["name"],
        "slug": definition["slug"],
        "price_monthly": definition["price_monthly"],
        "price_yearly": definition["price_yearly"],
        "description": definition["description"],
        "features": json.dumps(definition["features"], ensure_ascii=False, sort_keys=True),
        "is_active": True,
    }


async def ensure_default_plans(db: AsyncSession) -> dict[str, Plan]:
    result = await db.execute(
        select(Plan).where(Plan.slug.in_([p["slug"] for p in DEFAULT_PLAN_DEFINITIONS]))
    )
    existing = {plan.slug: plan for plan in result.scalars().all()}
    plans: dict[str, Plan] = {}
    for definition in DEFAULT_PLAN_DEFINITIONS:
        payload = plan_payload(definition)
        slug = str(definition["slug"])
        plan = existing.get(slug)
        if plan is None:
            plan = Plan(**payload)
            db.add(plan)
        else:
            for key, value in payload.items():
                setattr(plan, key, value)
        plans[slug] = plan
    await db.flush()
    return plans


async def ensure_trial_subscription(db: AsyncSession, tenant_id: UUID) -> Subscription:
    plans = await ensure_default_plans(db)
    active = (
        await db.execute(
            select(Subscription)
            .where(
                Subscription.tenant_id == tenant_id,
                Subscription.status.in_(["active", "trialing"]),
            )
            .order_by(Subscription.created_at.desc())
            .limit(1)
        )
    ).scalar_one_or_none()
    if active is not None:
        return active
    now = datetime.now(UTC)
    sub = Subscription(
        tenant_id=tenant_id,
        plan_id=plans["growth"].id,
        status="trialing",
        starts_at=now,
        ends_at=now + timedelta(days=TRIAL_DAYS),
        auto_renew=False,
    )
    db.add(sub)
    await db.flush()
    return sub
