"""Stripe webhook handler.

Handles both:
- SaaS billing: checkout.session.completed -> activate tenant subscription
- Customer payments: checkout.session.completed -> update order status
- Subscription lifecycle: customer.subscription.updated/deleted

Idempotent via Stripe event ID deduplication (in-memory set).
"""

from __future__ import annotations

from datetime import UTC, datetime
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from apps.api.src.core.config import settings
from apps.api.src.core.database import get_db
from apps.api.src.infrastructure.db.models import (
    Order,
    OrderPayment,
    OrderStatusHistory,
    Plan,
    Subscription,
)

router = APIRouter()

# In-memory set of recently processed Stripe event IDs for idempotency.
# Stripe retries webhooks for up to 3 days, but in practice most retries
# happen within seconds/minutes. A restart clears this set, which is
# acceptable because the payment status check is also idempotent at the
# DB level (re-applying the same status is a no-op).
_processed_event_ids: set[str] = set()


@router.post("/stripe")
async def stripe_webhook(request: Request, db: AsyncSession = Depends(get_db)) -> dict[str, str]:
    """Handle Stripe webhook events with idempotency.

    Verifies stripe-signature header, then dispatches by event type:
    - checkout.session.completed: SaaS billing or customer payment
    - payment_intent.succeeded/failed: Payment status updates
    - customer.subscription.updated/deleted: Subscription lifecycle
    """
    payload = await request.body()
    sig = request.headers.get("stripe-signature", "")

    # Verify signature using stripe library or manual fallback
    event: dict | None = None
    try:
        import stripe  # type: ignore[import-not-found,import-untyped]

        stripe.api_key = settings.stripe_secret_key
        event = stripe.Webhook.construct_event(payload, sig, settings.stripe_webhook_secret)
    except ImportError:
        import json

        from apps.api.src.infrastructure.payments.stripe_checkout import (
            verify_stripe_webhook,
        )

        payload_str = payload.decode()
        if not verify_stripe_webhook(payload_str, sig):
            raise HTTPException(status_code=400, detail="Invalid signature") from None
        event = json.loads(payload_str)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    # Idempotency: skip re-processed events
    event_id = event.get("id", "")
    if event_id and event_id in _processed_event_ids:
        return {"status": "duplicate", "event_id": event_id}
    if event_id:
        _processed_event_ids.add(event_id)

    event_type = event["type"]

    if event_type == "checkout.session.completed":
        await _handle_checkout_completed(db, event)

    elif event_type == "payment_intent.succeeded":
        await _handle_payment_status(db, event, "approved")

    elif event_type == "payment_intent.payment_failed":
        await _handle_payment_status(db, event, "failed")

    elif event_type in ("customer.subscription.updated", "customer.subscription.deleted"):
        await _handle_subscription_update(db, event)

    return {"status": "ok"}


async def _handle_checkout_completed(db: AsyncSession, event: dict) -> None:
    """Handle checkout.session.completed for both SaaS billing and customer orders."""
    session = event["data"]["object"]
    client_reference_id = session.get("client_reference_id", "")
    metadata = session.get("metadata", {})

    # SaaS billing path: metadata has tenant_id + plan_slug
    tenant_id = metadata.get("tenant_id")
    plan_slug = metadata.get("plan_slug")
    if tenant_id and plan_slug:
        await _activate_subscription(
            db,
            UUID(tenant_id),
            plan_slug,
            session.get("subscription"),
        )
        return

    # Customer payment path: client_reference_id = order_id
    if client_reference_id:
        await _update_order_payment(db, client_reference_id, session.get("id", ""), "approved")


async def _handle_payment_status(db: AsyncSession, event: dict, status: str) -> None:
    """Handle payment_intent.succeeded/failed events."""
    payment_intent = event["data"]["object"]
    pi_id = payment_intent.get("id", "")
    order_id = payment_intent.get("metadata", {}).get("order_id")
    if not order_id:
        # Try client_reference_id fallback
        order_id = payment_intent.get("client_reference_id", "")

    if order_id:
        await _update_order_payment(db, order_id, pi_id, status)


async def _update_order_payment(
    db: AsyncSession,
    order_ref: str,
    external_id: str,
    status: str,
) -> None:
    """Update payment and order status based on Stripe event.

    Multiple Stripe objects (checkout.session, payment_intent) may reference
    the same order. We accept updates from any of them, with the external_id
    tracking the most recent Stripe object that provided an update.
    """
    try:
        order_uuid = UUID(order_ref)
    except ValueError:
        return

    query = select(Order).where(Order.id == order_uuid)
    order = (await db.execute(query)).scalar_one_or_none()
    if not order:
        return

    # Find or create payment record
    payment_query = select(OrderPayment).where(OrderPayment.order_id == order.id)
    payment = (await db.execute(payment_query)).scalar_one_or_none()

    if not payment:
        payment = OrderPayment(
            id=uuid4(),
            order_id=order.id,
            method="card",
            amount=order.total,
            status=status,
            external_id=external_id,
        )
        db.add(payment)
    else:
        old_status = payment.status
        if old_status == status:
            return  # Already at target status
        payment.status = status
        payment.external_id = external_id

    if status == "approved":
        payment.paid_at = datetime.now(UTC)

    # Update order status
    old_order_status = order.status
    if status == "approved":
        order.status = "paid"
    elif status == "failed" and order.status == "pending_payment":
        order.status = "payment_failed"

    if old_order_status != order.status:
        db.add(
            OrderStatusHistory(
                order_id=order.id,
                old_status=old_order_status,
                new_status=order.status,
                changed_by=None,
                note=f"Stripe webhook: {status}",
            )
        )

    await db.commit()


async def _handle_subscription_update(db: AsyncSession, event: dict) -> None:
    """Handle customer.subscription.updated/deleted events."""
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


async def _activate_subscription(
    db: AsyncSession,
    tenant_id: UUID,
    plan_slug: str,
    stripe_subscription_id: str | None,
) -> None:
    """Activate or upgrade a tenant subscription after successful Stripe payment."""
    plan = (await db.execute(select(Plan).where(Plan.slug == plan_slug))).scalar_one_or_none()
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
