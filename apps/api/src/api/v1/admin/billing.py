"""Stripe billing for SaaS tenants."""

from __future__ import annotations

import json
from datetime import UTC, datetime
from typing import Any
from uuid import UUID

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from apps.api.src.api.v1.dependencies.auth import require_permission, require_store
from apps.api.src.core.config import settings
from apps.api.src.core.database import get_db
from apps.api.src.core.error_messages import error_response
from apps.api.src.domain.plans import ensure_default_plans, ensure_trial_subscription
from apps.api.src.infrastructure.cache.admin_cache import admin_cache
from apps.api.src.infrastructure.db.models import Entitlement, Plan, Store, Subscription, Tenant

router = APIRouter(dependencies=[Depends(require_permission("manage_settings"))])


def _stripe():
    if not settings.stripe_secret_key:
        return None
    try:
        import stripe  # type: ignore[import-not-found,import-untyped]

        stripe.api_key = settings.stripe_secret_key
        return stripe
    except ImportError:
        return None


@router.get("/billing/plans")
async def list_plans(db: AsyncSession = Depends(get_db)) -> dict[str, Any]:
    # Try Redis cache first (3600s TTL — plans rarely change)
    cached = await admin_cache.get_plans()
    if cached is not None:
        return cached

    await ensure_default_plans(db)
    await db.commit()
    rows = (await db.execute(select(Plan).where(Plan.is_active.is_(True)))).scalars().all()
    result = {
        "data": [
            {
                "id": str(p.id),
                "name": p.name,
                "slug": p.slug,
                "price_monthly": p.price_monthly,
                "price_yearly": p.price_yearly,
                "features": json.loads(p.features) if p.features else {},
            }
            for p in rows
        ]
    }

    # Cache for 3600s
    await admin_cache.set_plans(result)
    return result


class CheckoutBody(BaseModel):
    plan_slug: str


async def _sandbox_switch_plan(
    db: AsyncSession,
    tenant_id: UUID,
    plan: Plan,
) -> dict[str, Any]:
    """Switch tenant subscription without Stripe (sandbox/dev mode)."""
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

    now = datetime.now(UTC)
    if sub:
        sub.plan_id = plan.id
        sub.status = "active"
        sub.ends_at = None
        await db.execute(
            delete(Entitlement).where(Entitlement.subscription_id == sub.id)
        )
    else:
        sub = Subscription(
            tenant_id=tenant_id,
            plan_id=plan.id,
            status="active",
            starts_at=now,
            auto_renew=False,
        )
        db.add(sub)

    await db.flush()

    return {
        "sandbox": True,
        "plan_slug": plan.slug,
        "plan_name": plan.name,
        "message": f"Plano alterado para {plan.name} no ambiente sandbox.",
    }


@router.post("/billing/checkout")
async def create_checkout(
    body: CheckoutBody,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    stripe = _stripe()
    if not stripe:
        if settings.environment != "production":
            plan = (
                await db.execute(
                    select(Plan).where(Plan.slug == body.plan_slug, Plan.is_active.is_(True))
                )
            ).scalar_one_or_none()
            if not plan:
                raise error_response("not_found.plan", 404)
            result = await _sandbox_switch_plan(db, store.tenant_id, plan)
            await db.commit()
            await admin_cache.invalidate_plans()
            return {"data": result}
        raise error_response("payment.stripe_not_configured", 503)

    plan = (
        await db.execute(select(Plan).where(Plan.slug == body.plan_slug, Plan.is_active.is_(True)))
    ).scalar_one_or_none()
    if not plan:
        raise error_response("not_found.plan", 404)

    price_map = {
        "starter": settings.stripe_price_starter,
        "growth": settings.stripe_price_pro,
        "scale": settings.stripe_price_premium,
    }
    price_id = price_map.get(body.plan_slug, "")
    if not price_id:
        raise error_response("payment.price_not_configured", 400)

    tenant = (await db.execute(select(Tenant).where(Tenant.id == store.tenant_id))).scalar_one()

    if not tenant.stripe_customer_id:
        customer = stripe.Customer.create(
            email=settings.admin_email,
            name=tenant.name,
            metadata={"tenant_id": str(tenant.id)},
        )
        tenant.stripe_customer_id = customer.id
        await db.commit()

    session = stripe.checkout.Session.create(
        customer=tenant.stripe_customer_id,
        mode="subscription",
        line_items=[{"price": price_id, "quantity": 1}],
        success_url=f"{settings.admin_app_url}/assinatura?success=1",
        cancel_url=f"{settings.admin_app_url}/assinatura?canceled=1",
        metadata={"tenant_id": str(tenant.id), "plan_slug": body.plan_slug},
    )
    return {"data": {"checkout_url": session.url}}


@router.post("/billing/start-trial")
async def start_trial(
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    sub = await ensure_trial_subscription(db, store.tenant_id)
    await db.commit()
    await db.refresh(sub)
    return {
        "data": {
            "status": sub.status,
            "trial_ends_at": sub.ends_at.isoformat() if sub.ends_at else None,
        }
    }


@router.get("/billing/portal")
async def billing_portal(
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    stripe = _stripe()
    if not stripe:
        raise error_response("payment.stripe_not_configured", 503)

    tenant = (await db.execute(select(Tenant).where(Tenant.id == store.tenant_id))).scalar_one()
    if not tenant.stripe_customer_id:
        raise error_response("payment.stripe_no_customer", 400)

    session = stripe.billing_portal.Session.create(
        customer=tenant.stripe_customer_id,
        return_url=f"{settings.admin_app_url}/assinatura",
    )
    return {"data": {"portal_url": session.url}}


@router.get("/billing/invoices")
async def list_invoices(
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    stripe = _stripe()
    tenant = (await db.execute(select(Tenant).where(Tenant.id == store.tenant_id))).scalar_one()

    if not stripe or not tenant.stripe_customer_id:
        return {"data": []}

    invoices = stripe.Invoice.list(customer=tenant.stripe_customer_id, limit=12)
    return {
        "data": [
            {
                "id": inv.id,
                "amount": inv.amount_paid / 100,
                "currency": inv.currency.upper(),
                "status": inv.status,
                "created": inv.created,
                "pdf_url": inv.invoice_pdf,
            }
            for inv in invoices.data
        ]
    }
