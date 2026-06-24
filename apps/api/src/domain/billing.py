"""SaaS billing lifecycle jobs.

`suspend_overdue_accounts` is the dunning sweep: expired trials and past_due
subscriptions past the grace window are moved to `suspended`, which the
entitlement gate then treats as no access (see [[entitlements]]).
"""

from __future__ import annotations

from datetime import UTC, datetime, timedelta

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from apps.api.src.domain.entitlements import BILLING_GRACE_DAYS
from apps.api.src.infrastructure.db.models import Subscription


async def suspend_overdue_accounts(db: AsyncSession) -> int:
    """Suspend expired trials and past_due subscriptions beyond the grace period.

    Returns the number of subscriptions suspended.
    """
    now = datetime.now(UTC)
    grace_cutoff = now - timedelta(days=BILLING_GRACE_DAYS)

    subs = (
        await db.execute(
            select(Subscription).where(Subscription.status.in_(["trialing", "past_due"]))
        )
    ).scalars().all()

    suspended = 0
    for s in subs:
        end = s.ends_at
        if not end:
            continue
        if s.status == "trialing" and end < now:
            s.status = "suspended"
            suspended += 1
        elif s.status == "past_due" and end < grace_cutoff:
            s.status = "suspended"
            suspended += 1

    if suspended:
        await db.commit()
    return suspended
