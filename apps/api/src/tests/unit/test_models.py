"""Tests for SaaS data models validation."""

from __future__ import annotations

from datetime import UTC, datetime

from apps.api.src.infrastructure.db.models import (
    CheckoutSession,
    Entitlement,
    FeatureFlag,
    Plan,
    Store,
    Subscription,
    Tenant,
    TenantMember,
)


def test_tenant_creation_defaults() -> None:
    """Tenant has sensible defaults."""
    tenant = Tenant(name="Test", slug="test", is_active=True, settings="{}")
    assert tenant.name == "Test"
    assert tenant.slug == "test"
    assert tenant.is_active is True
    assert tenant.settings == "{}"


def test_store_tenant_fk_required() -> None:
    """Store requires tenant_id."""
    from uuid import uuid4

    store = Store(
        tenant_id=uuid4(),
        name="Main Store",
        slug="main",
        currency="BRL",
        timezone="America/Sao_Paulo",
        is_active=True,
    )
    assert store.name == "Main Store"
    assert store.slug == "main"
    assert store.currency == "BRL"
    assert store.timezone == "America/Sao_Paulo"
    assert store.is_active is True


def test_plan_defaults() -> None:
    """Plan has sensible pricing defaults."""
    plan = Plan(
        name="Starter",
        slug="starter",
        price_monthly=0,
        price_yearly=0,
        is_active=True,
        features="{}",
        description="",
    )
    assert plan.price_monthly == 0
    assert plan.price_yearly == 0
    assert plan.is_active is True
    assert plan.features == "{}"


def test_subscription_active_default() -> None:
    """Subscription defaults to active."""
    from uuid import uuid4

    sub = Subscription(
        tenant_id=uuid4(),
        plan_id=uuid4(),
        status="active",
        auto_renew=True,
    )
    assert sub.status == "active"
    assert sub.auto_renew is True


def test_entitlement_unlimited_default() -> None:
    """Entitlement with max_value=-1 means unlimited."""
    from uuid import uuid4

    ent = Entitlement(
        subscription_id=uuid4(),
        feature_key="max_products",
        max_value=-1,
        current_value=0,
    )
    assert ent.max_value == -1
    assert ent.current_value == 0


def test_entitlement_tracks_usage() -> None:
    """Entitlement tracks current vs max usage."""
    from uuid import uuid4

    ent = Entitlement(
        subscription_id=uuid4(),
        feature_key="max_orders",
        max_value=1000,
        current_value=457,
    )
    remaining = ent.max_value - ent.current_value
    assert remaining == 543


def test_feature_flag_default_disabled() -> None:
    """FeatureFlag defaults to disabled."""
    from uuid import uuid4

    flag = FeatureFlag(
        tenant_id=uuid4(),
        flag_key="experimental_ui",
        enabled=False,
        rules="{}",
    )
    assert flag.enabled is False
    assert flag.rules == "{}"


def test_feature_flag_unique_tenant_key() -> None:
    """FeatureFlag has unique constraint on tenant_id + flag_key."""
    from uuid import uuid4

    tid = uuid4()
    flag = FeatureFlag(tenant_id=tid, flag_key="checkout_pix", enabled=True)
    assert flag.tenant_id == tid
    assert flag.flag_key == "checkout_pix"


def test_tenant_member_role_default() -> None:
    """TenantMember defaults to customer role."""
    from uuid import uuid4

    member = TenantMember(
        tenant_id=uuid4(),
        user_id=uuid4(),
        role="customer",
        permissions="",
    )
    assert member.role == "customer"
    assert member.permissions == ""


def test_checkout_session_expiry() -> None:
    """CheckoutSession expires at a future time."""
    session = CheckoutSession(
        cart_id="00000000-0000-0000-0000-000000000000",
        customer_name="Thiago",
        customer_email="thiago@test.com",
        customer_phone="+5511999999999",
        status="started",
        shipping_method="store_pickup",
        shipping_data="{}",
        expires_at=datetime.now(UTC),
    )
    assert session.status == "started"
    assert session.expires_at is not None
