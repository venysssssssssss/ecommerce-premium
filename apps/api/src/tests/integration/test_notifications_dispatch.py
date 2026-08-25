"""Sprint 02 §1: order notifications are emitted/dispatched for the main events.

- Marking an order ``shipped`` in the admin queues an ``order_shipped`` outbox
  event (the worker then renders + sends it; delivery itself is covered by
  ``test_order_email_mailpit``).
- The admin test-send endpoint drives the real NotificationService pipeline.

``order_created`` and ``order_paid`` emission is asserted in
``test_money_path_rails``.
"""

from __future__ import annotations

from decimal import Decimal
from uuid import uuid4

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from apps.api.src.api.v1.dependencies.auth import _require_store_access_proxy, require_auth
from apps.api.src.domain.notifications import NotificationEvent
from apps.api.src.infrastructure.db.models import Order, OutboxEvent, Store, Tenant, User
from apps.api.src.main import app


@pytest.fixture
async def shipped_store(db_session: AsyncSession) -> Store:
    tenant = Tenant(id=uuid4(), name="Notif Tenant", slug=f"notif-{uuid4().hex[:8]}")
    db_session.add(tenant)
    await db_session.flush()
    store = Store(
        id=uuid4(),
        tenant_id=tenant.id,
        name="Loja Notif",
        slug=f"notif-store-{uuid4().hex[:8]}",
        is_active=True,
    )
    db_session.add(store)
    await db_session.commit()
    return store


@pytest.fixture
def admin_overrides(shipped_store: Store):
    admin = User(
        id=uuid4(),
        name="Notif Admin",
        email=f"notif-admin-{uuid4().hex[:8]}@example.com",
        hashed_password="not-used",
        role="admin",
        is_platform_admin=True,
        is_active=True,
    )

    async def override_require_auth() -> User:
        return admin

    async def override_store_access() -> Store:
        return shipped_store

    app.dependency_overrides[require_auth] = override_require_auth
    app.dependency_overrides[_require_store_access_proxy] = override_store_access
    yield
    app.dependency_overrides.clear()


async def _seed_paid_order(db_session: AsyncSession, store: Store) -> Order:
    order = Order(
        id=uuid4(),
        store_id=store.id,
        order_number=f"NT-{uuid4().hex[:8].upper()}",
        customer_name="Cliente Notif",
        customer_email=f"cliente-{uuid4().hex[:6]}@test.com",
        customer_phone="11999990000",
        status="paid",
        total=Decimal("150.00"),
        tracking_code="BR999",
    )
    db_session.add(order)
    await db_session.commit()
    return order


async def test_marking_shipped_emits_order_shipped_event(
    db_session: AsyncSession, shipped_store: Store, admin_overrides
) -> None:
    order = await _seed_paid_order(db_session, shipped_store)

    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="https://admin.test",
        headers={"X-Store-Slug": shipped_store.slug, "X-Requested-With": "XMLHttpRequest"},
    ) as client:
        resp = await client.patch(
            f"/api/v1/admin/orders/{order.id}/status",
            json={"status": "shipped"},
        )
    assert resp.status_code == 200, resp.text

    event = (
        await db_session.execute(
            select(OutboxEvent.payload).where(
                OutboxEvent.aggregate_id == str(order.id),
                OutboxEvent.event_type == NotificationEvent.ORDER_SHIPPED.value,
            )
        )
    ).scalar_one_or_none()
    assert event is not None
    assert order.customer_email in event


async def test_test_send_endpoint_dispatches_whatsapp(
    db_session: AsyncSession, shipped_store: Store, admin_overrides
) -> None:
    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="https://admin.test",
        headers={"X-Store-Slug": shipped_store.slug, "X-Requested-With": "XMLHttpRequest"},
    ) as client:
        resp = await client.post(
            "/api/v1/admin/notifications/test-send",
            json={
                "event_type": "order_created",
                "recipient": "5511999990000",
                "channel": "whatsapp",
            },
        )
    assert resp.status_code == 200, resp.text
    data = resp.json()["data"]
    assert data["channel"] == "whatsapp"
    assert data["sent"] is True
