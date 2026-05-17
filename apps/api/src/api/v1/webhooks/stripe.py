"""Stripe webhook handler."""

from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from apps.api.src.core.config import settings
from apps.api.src.core.database import get_db
from apps.api.src.infrastructure.db.models import Plan, Subscription

router = APIRouter()


@router.post("/stripe")
async def stripe_webhook(request: Request, db: AsyncSession = Depends(get_db)) -> dict[str, str]:
    payload = await request.body()
    sig = request.headers.get("stripe-signature", "")

    if not settings.stripe_webhook_secret:
        raise HTTPException(status_code=503, detail="Webhook secret not configured")

    try:
        import stripe

        stripe.api_key = settings.stripe_secret_key
        event = stripe.Webhook.construct_event(
            payload, sig, settings.stripe_webhook_secret
        )
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    if event["type"] == "checkout.session.completed":
        session = event["data"]["object"]
        tenant_id = session.get("metadata", {}).get("tenant_id")
        plan_slug = session.get("metadata", {}).get("plan_slug")
        if tenant_id and plan_slug:
            await _activate_subscription(
                db,
                UUID(tenant_id),
                plan_slug,
                session.get("subscription"),
            )

    elif event["type"] in ("customer.subscription.updated", "customer.subscription.deleted"):
        sub_obj = event["data"]["object"]
        stripe_sub_id = sub_obj.get("id")
        status = sub_obj.get("status", "canceled")
        result = await db.execute(
            select(Subscription).where(Subscription.stripe_subscription_id == stripe_sub_id)
        )
        sub = result.scalar_one_or_none()
        if sub:
            sub.status = "active" if status in ("active", "trialing") else status
            await db.commit()

    return {"status": "ok"}


async def _activate_subscription(
    db: AsyncSession,
    tenant_id: UUID,
    plan_slug: str,
    stripe_subscription_id: str | None,
) -> None:
    plan = (
        await db.execute(select(Plan).where(Plan.slug == plan_slug))
    ).scalar_one_or_none()
    if not plan:
        return

    existing = (
        await db.execute(
            select(Subscription).where(
                Subscription.tenant_id == tenant_id,
                Subscription.status.in_(["active", "trialing"]),
            )
        )
    ).scalar_one_or_none()

    if existing:
        existing.plan_id = plan.id
        existing.status = "active"
        existing.stripe_subscription_id = stripe_subscription_id
    else:
        from datetime import UTC, datetime
        from uuid import uuid4

        sub = Subscription(
            id=uuid4(),
            tenant_id=tenant_id,
            plan_id=plan.id,
            status="active",
            starts_at=datetime.now(UTC),
            stripe_subscription_id=stripe_subscription_id,
        )
        db.add(sub)

    await db.commit()
