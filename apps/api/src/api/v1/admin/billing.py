"""Stripe billing for SaaS tenants."""

from __future__ import annotations

import json
from typing import Any

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from apps.api.src.api.v1.dependencies.auth import require_permission, require_store
from apps.api.src.core.config import settings
from apps.api.src.core.database import get_db
from apps.api.src.domain.plans import ensure_default_plans, ensure_trial_subscription
from apps.api.src.infrastructure.db.models import Plan, Store, Tenant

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
    await ensure_default_plans(db)
    await db.commit()
    rows = (await db.execute(select(Plan).where(Plan.is_active.is_(True)))).scalars().all()
    return {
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


class CheckoutBody(BaseModel):
    plan_slug: str


@router.post("/billing/checkout")
async def create_checkout(
    body: CheckoutBody,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    stripe = _stripe()
    if not stripe:
        raise HTTPException(status_code=503, detail="Stripe not configured")

    plan = (
        await db.execute(select(Plan).where(Plan.slug == body.plan_slug, Plan.is_active.is_(True)))
    ).scalar_one_or_none()
    if not plan:
        raise HTTPException(status_code=404, detail="Plan not found")

    price_map = {
        "starter": settings.stripe_price_starter,
        "growth": settings.stripe_price_pro,
        "scale": settings.stripe_price_premium,
    }
    price_id = price_map.get(body.plan_slug, "")
    if not price_id:
        raise HTTPException(status_code=400, detail="Stripe price not configured for plan")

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
        raise HTTPException(status_code=503, detail="Stripe not configured")

    tenant = (await db.execute(select(Tenant).where(Tenant.id == store.tenant_id))).scalar_one()
    if not tenant.stripe_customer_id:
        raise HTTPException(status_code=400, detail="No Stripe customer for tenant")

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
