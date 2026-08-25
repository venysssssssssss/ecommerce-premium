from __future__ import annotations

from datetime import UTC, datetime, timedelta
from decimal import Decimal
from uuid import uuid4

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from apps.api.src.api.v1.dependencies.auth import _require_store_access_proxy, require_auth
from apps.api.src.infrastructure.db.models import (
    InventoryLevel,
    Order,
    OrderItem,
    Product,
    ProductVariant,
    Review,
    StockLocation,
    Store,
    Tenant,
    User,
)
from apps.api.src.main import app


async def _create_store(db_session: AsyncSession, name: str) -> Store:
    tenant = Tenant(id=uuid4(), name=f"{name} Tenant", slug=f"{name.lower()}-{uuid4().hex[:8]}")
    db_session.add(tenant)
    await db_session.flush()
    store = Store(
        id=uuid4(),
        tenant_id=tenant.id,
        name=name,
        slug=f"{name.lower()}-store-{uuid4().hex[:8]}",
        is_active=True,
    )
    db_session.add(store)
    await db_session.commit()
    return store


@pytest.fixture
async def growth_store(db_session: AsyncSession) -> Store:
    return await _create_store(db_session, "Growth")


@pytest.fixture
async def growth_seed(db_session: AsyncSession, growth_store: Store) -> tuple[Store, Product]:
    product = Product(
        id=uuid4(),
        store_id=growth_store.id,
        name="Produto Parado",
        slug=f"produto-parado-{uuid4().hex[:8]}",
        status="published",
    )
    db_session.add(product)
    await db_session.flush()

    variant = ProductVariant(
        id=uuid4(),
        product_id=product.id,
        store_id=growth_store.id,
        sku=f"GROWTH-{uuid4().hex[:8]}",
        name="Default",
        price=Decimal("99.90"),
        is_active=True,
    )
    db_session.add(variant)
    await db_session.flush()

    location = StockLocation(
        id=uuid4(),
        store_id=growth_store.id,
        name="Loja Principal",
        code=f"GROWTH-{uuid4().hex[:8]}",
        is_active=True,
    )
    db_session.add(location)
    await db_session.flush()

    db_session.add(
        InventoryLevel(
            id=uuid4(),
            variant_id=variant.id,
            location_id=location.id,
            quantity=8,
            reserved_quantity=0,
        )
    )

    stagnant_product = Product(
        id=uuid4(),
        store_id=growth_store.id,
        name="Produto Sem Giro",
        slug=f"produto-sem-giro-{uuid4().hex[:8]}",
        status="published",
    )
    db_session.add(stagnant_product)
    await db_session.flush()

    stagnant_variant = ProductVariant(
        id=uuid4(),
        product_id=stagnant_product.id,
        store_id=growth_store.id,
        sku=f"STOPPED-{uuid4().hex[:8]}",
        name="Default",
        price=Decimal("49.90"),
        is_active=True,
    )
    db_session.add(stagnant_variant)
    await db_session.flush()

    db_session.add(
        InventoryLevel(
            id=uuid4(),
            variant_id=stagnant_variant.id,
            location_id=location.id,
            quantity=4,
            reserved_quantity=0,
        )
    )

    customer = User(
        id=uuid4(),
        name="Cliente Growth",
        email=f"growth-{uuid4().hex[:8]}@example.com",
        hashed_password="not-used",
        role="customer",
        is_admin=False,
        is_active=True,
    )
    db_session.add(customer)
    await db_session.flush()

    order = Order(
        id=uuid4(),
        store_id=growth_store.id,
        order_number=f"GROWTH-{uuid4().hex[:8]}",
        customer_id=customer.id,
        customer_name=customer.name,
        customer_email=customer.email,
        customer_phone="11999990000",
        status="paid",
        subtotal=Decimal("99.90"),
        total=Decimal("99.90"),
        shipping_method="store_pickup",
        created_at=datetime.now(UTC) - timedelta(hours=2),
    )
    db_session.add(order)
    await db_session.flush()

    db_session.add(
        OrderItem(
            id=uuid4(),
            order_id=order.id,
            variant_id=variant.id,
            product_name=product.name,
            variant_name=variant.name,
            sku=variant.sku,
            quantity=3,
            unit_price=Decimal("99.90"),
            total_price=Decimal("299.70"),
        )
    )

    db_session.add(
        Review(
            id=uuid4(),
            product_id=product.id,
            user_id=customer.id,
            store_id=growth_store.id,
            rating=5,
            title="Bom produto",
            comment="Gostei",
            is_approved=False,
        )
    )
    await db_session.commit()
    return growth_store, product


@pytest.fixture
async def growth_admin_overrides(db_session: AsyncSession, growth_store: Store):
    admin = User(
        id=uuid4(),
        name="Admin Growth",
        email=f"admin-growth-{uuid4().hex[:8]}@example.com",
        hashed_password="not-used",
        role="admin",
        is_platform_admin=True,
        is_active=True,
    )
    db_session.add(admin)
    await db_session.commit()

    async def override_require_auth() -> User:
        return admin

    async def override_store_access() -> Store:
        return growth_store

    app.dependency_overrides[require_auth] = override_require_auth
    app.dependency_overrides[_require_store_access_proxy] = override_store_access
    yield
    app.dependency_overrides.clear()


async def test_growth_actions_return_action_cards_and_can_be_dismissed(
    growth_seed: tuple[Store, Product],
    growth_admin_overrides,
) -> None:
    store, _product = growth_seed

    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="https://admin.test",
    ) as client:
        response = await client.get(
            "/api/v1/admin/growth/actions",
            headers={"X-Store-Slug": store.slug},
        )
        assert response.status_code == 200, response.text
        actions = response.json()["data"]

        assert len(actions) <= 7
        action_ids = {action["id"] for action in actions}
        assert "paid-awaiting-shipment" in action_ids
        assert "pending-reviews" in action_ids
        assert "stagnant-stock" in action_ids
        for action in actions:
            assert action["severity"] in {"urgent", "opportunity", "info"}
            assert action["cta"]["href"].startswith("/")
            assert action["cta"]["label"]
            assert action["reason"]

        dismiss_response = await client.patch(
            "/api/v1/admin/growth/actions/paid-awaiting-shipment/dismiss",
            headers={"X-Store-Slug": store.slug},
            json={"status": "completed"},
        )
        assert dismiss_response.status_code == 200, dismiss_response.text
        assert dismiss_response.json()["data"]["status"] == "completed"

        after_dismiss = await client.get(
            "/api/v1/admin/growth/actions",
            headers={"X-Store-Slug": store.slug},
        )
        assert "paid-awaiting-shipment" not in {
            action["id"] for action in after_dismiss.json()["data"]
        }


async def test_growth_actions_empty_when_store_has_no_matching_data_and_do_not_cross_tenant(
    db_session: AsyncSession,
    growth_store: Store,
    growth_admin_overrides,
) -> None:
    other_store = await _create_store(db_session, "OtherGrowth")
    db_session.add(
        Order(
            id=uuid4(),
            store_id=other_store.id,
            order_number=f"OTHER-{uuid4().hex[:8]}",
            customer_name="Outro Cliente",
            customer_email="outro@example.com",
            customer_phone="11911112222",
            status="paid",
            subtotal=Decimal("50.00"),
            total=Decimal("50.00"),
            shipping_method="store_pickup",
        )
    )
    await db_session.commit()

    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="https://admin.test",
    ) as client:
        response = await client.get(
            "/api/v1/admin/growth/actions",
            headers={"X-Store-Slug": growth_store.slug},
        )

    assert response.status_code == 200, response.text
    assert response.json()["data"] == []
