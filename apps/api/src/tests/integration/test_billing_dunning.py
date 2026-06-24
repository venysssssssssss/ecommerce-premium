"""Sprint 05: dunning — expired trial / overdue past_due get suspended + blocked."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from uuid import uuid4

import pytest

from apps.api.src.domain.billing import suspend_overdue_accounts
from apps.api.src.domain.entitlements import BILLING_GRACE_DAYS, account_block_reason
from apps.api.src.domain.plans import ensure_default_plans
from apps.api.src.infrastructure.db.models import Subscription, Tenant


@pytest.mark.asyncio
async def test_dunning_suspend_and_block(db_session):
    plans = await ensure_default_plans(db_session)
    plan_id = plans["growth"].id
    now = datetime.now(UTC)

    t = Tenant(id=uuid4(), name="T", slug=f"t-{uuid4().hex[:8]}")
    db_session.add(t)
    await db_session.flush()

    expired_trial = Subscription(
        id=uuid4(), tenant_id=t.id, plan_id=plan_id, status="trialing",
        starts_at=now - timedelta(days=30), ends_at=now - timedelta(days=1),
    )
    overdue = Subscription(
        id=uuid4(), tenant_id=t.id, plan_id=plan_id, status="past_due",
        starts_at=now - timedelta(days=60), ends_at=now - timedelta(days=BILLING_GRACE_DAYS + 1),
    )
    in_grace = Subscription(
        id=uuid4(), tenant_id=t.id, plan_id=plan_id, status="past_due",
        starts_at=now - timedelta(days=10), ends_at=now - timedelta(days=1),
    )
    active = Subscription(
        id=uuid4(), tenant_id=t.id, plan_id=plan_id, status="active",
        starts_at=now, ends_at=now + timedelta(days=20),
    )
    db_session.add_all([expired_trial, overdue, in_grace, active])
    await db_session.commit()

    assert account_block_reason(expired_trial) == "trial_expired"
    assert account_block_reason(overdue) == "payment_overdue"
    assert account_block_reason(in_grace) is None
    assert account_block_reason(active) is None

    count = await suspend_overdue_accounts(db_session)
    assert count == 2

    for s in (expired_trial, overdue):
        await db_session.refresh(s)
        assert s.status == "suspended"
    await db_session.refresh(in_grace)
    assert in_grace.status == "past_due"
