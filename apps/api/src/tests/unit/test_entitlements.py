import pytest
from datetime import UTC, datetime, timedelta
from uuid import uuid4
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from fastapi import HTTPException

from apps.api.src.domain.entitlements import (
    get_tenant_limits,
    get_dynamic_current_value,
    check_entitlement,
    increment_usage,
)
from apps.api.src.infrastructure.db.models import (
    Tenant,
    Store,
    User,
    TenantMember,
    Subscription,
    Plan,
    Entitlement,
)


@pytest.mark.asyncio
async def test_get_tenant_limits_default(db_session: AsyncSession) -> None:
    tenant_id = uuid4()
    limits = await get_tenant_limits(db_session, tenant_id)
    assert limits["max_products"] == 100
    assert limits["max_users"] == 3
    assert limits["max_stores"] == 1
    assert limits["max_orders_month"] == 500


@pytest.mark.asyncio
async def test_entitlements_enforcement_flow(db_session: AsyncSession) -> None:
    # 1. Setup Tenant and Active Subscription
    tenant = Tenant(id=uuid4(), name="Entitlement Test", slug="ent-test")
    db_session.add(tenant)
    await db_session.flush()

    # Create plan
    plan = Plan(
        id=uuid4(),
        name="Scale Plan",
        slug="scale-plan",
        features='{"max_products": 2, "max_users": 2, "max_stores": 2, "max_orders_month": 5}',
    )
    db_session.add(plan)
    await db_session.flush()

    subscription = Subscription(
        id=uuid4(),
        tenant_id=tenant.id,
        plan_id=plan.id,
        status="active",
        ends_at=datetime.now(UTC) + timedelta(days=30),
    )
    db_session.add(subscription)
    await db_session.flush()

    # 2. Check limits initially (should pass)
    await check_entitlement(db_session, tenant.id, "max_stores")

    # 3. Increment usage to limit
    await increment_usage(db_session, tenant.id, "max_stores", value=1)
    await check_entitlement(db_session, tenant.id, "max_stores")

    # Increment further to exceed limit (max is 2)
    await increment_usage(db_session, tenant.id, "max_stores", value=1)
    with pytest.raises(HTTPException) as excinfo:
        await check_entitlement(db_session, tenant.id, "max_stores")
    assert excinfo.value.status_code == 402


@pytest.mark.asyncio
async def test_lazy_monthly_reset(db_session: AsyncSession) -> None:
    tenant = Tenant(id=uuid4(), name="Reset Test", slug="reset-test")
    db_session.add(tenant)
    await db_session.flush()

    plan = Plan(
        id=uuid4(),
        name="Basic Plan",
        slug="basic-plan",
        features='{"max_orders_month": 10}',
    )
    db_session.add(plan)
    await db_session.flush()

    subscription = Subscription(
        id=uuid4(),
        tenant_id=tenant.id,
        plan_id=plan.id,
        status="active",
    )
    db_session.add(subscription)
    await db_session.flush()

    # Seed an entitlement record updated in the past (last month)
    last_month = datetime.now(UTC) - timedelta(days=35)
    ent = Entitlement(
        id=uuid4(),
        subscription_id=subscription.id,
        feature_key="max_orders_month",
        max_value=10,
        current_value=8,
        updated_at=last_month,
    )
    db_session.add(ent)
    await db_session.flush()

    # Run check_entitlement -> should lazily reset current_value to 0
    await check_entitlement(db_session, tenant.id, "max_orders_month")
    
    # Reload and assert
    await db_session.refresh(ent)
    
    assert ent.current_value == 0
    assert ent.updated_at.month == datetime.now(UTC).month
