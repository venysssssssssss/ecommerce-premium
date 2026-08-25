from __future__ import annotations

import json
from datetime import UTC, datetime, timedelta
from decimal import Decimal
from uuid import uuid4

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from apps.api.src.api.v1.dependencies.auth import _require_store_access_proxy, require_auth
from apps.api.src.infrastructure.db.models import (
    Cart,
    CartItem,
    CheckoutSession,
    CustomerConsent,
    Product,
    ProductVariant,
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
        settings=json.dumps(
            {
                "whatsapp_enabled": True,
                "whatsapp_number": "+55 (11) 99999-0000",
            }
        ),
        is_active=True,
    )
    db_session.add(store)
    await db_session.commit()
    return store


async def _create_product(db_session: AsyncSession, store: Store) -> tuple[Product, ProductVariant]:
    product = Product(
        id=uuid4(),
        store_id=store.id,
        name="Tênis Brasil",
        slug=f"tenis-brasil-{uuid4().hex[:8]}",
        status="published",
    )
    db_session.add(product)
    await db_session.flush()
    variant = ProductVariant(
        id=uuid4(),
        product_id=product.id,
        store_id=store.id,
        sku=f"TENIS-{uuid4().hex[:8]}",
        name="38",
        price=Decimal("120.00"),
        is_active=True,
    )
    db_session.add(variant)
    await db_session.commit()
    return product, variant


async def _create_cart(
    db_session: AsyncSession,
    store: Store,
    product: Product,
    variant: ProductVariant,
    *,
    minutes_ago: int,
    customer_id=None,
    with_item: bool = True,
    customer_name: str = "Cliente WhatsApp",
    customer_email: str = "cliente@example.com",
    customer_phone: str = "11988887777",
    opted_in: bool = True,
) -> Cart:
    updated_at = datetime.now(UTC) - timedelta(minutes=minutes_ago)
    cart = Cart(
        id=uuid4(),
        store_id=store.id,
        customer_id=customer_id,
        session_id=f"session-{uuid4().hex[:8]}",
        subtotal=Decimal("120.00") if with_item else Decimal("0.00"),
        total=Decimal("120.00") if with_item else Decimal("0.00"),
        created_at=updated_at - timedelta(minutes=5),
        updated_at=updated_at,
    )
    db_session.add(cart)
    await db_session.flush()
    if with_item:
        db_session.add(
            CartItem(
                id=uuid4(),
                cart_id=cart.id,
                variant_id=variant.id,
                product_id=product.id,
                product_name=product.name,
                variant_name=variant.name,
                sku=variant.sku,
                quantity=1,
                unit_price=Decimal("120.00"),
                total_price=Decimal("120.00"),
                image_url="",
            )
        )
        db_session.add(
            CheckoutSession(
                id=uuid4(),
                cart_id=cart.id,
                customer_name=customer_name,
                customer_email=customer_email,
                customer_phone=customer_phone,
                shipping_method="store_pickup",
                status="started",
                created_at=updated_at,
            )
        )
        db_session.add(
            CustomerConsent(
                id=uuid4(),
                store_id=store.id,
                user_id=customer_id,
                email=customer_email,
                phone=customer_phone,
                channel="whatsapp",
                opted_in=opted_in,
                source="checkout",
                request_id=f"req-{uuid4().hex[:8]}",
            )
        )
    await db_session.commit()
    return cart


@pytest.fixture
async def abandoned_store(db_session: AsyncSession) -> Store:
    return await _create_store(db_session, "Abandoned")


@pytest.fixture
async def abandoned_admin_overrides(db_session: AsyncSession, abandoned_store: Store):
    admin = User(
        id=uuid4(),
        name="Admin Abandoned",
        email=f"admin-abandoned-{uuid4().hex[:8]}@example.com",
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
        return abandoned_store

    app.dependency_overrides[require_auth] = override_require_auth
    app.dependency_overrides[_require_store_access_proxy] = override_store_access
    yield
    app.dependency_overrides.clear()


async def test_abandoned_carts_list_filters_privacy_and_builds_whatsapp_message(
    db_session: AsyncSession,
    abandoned_store: Store,
    abandoned_admin_overrides,
) -> None:
    product, variant = await _create_product(db_session, abandoned_store)
    abandoned_cart = await _create_cart(
        db_session,
        abandoned_store,
        product,
        variant,
        minutes_ago=45,
        customer_name="Maria Zap",
        customer_email="maria@example.com",
        customer_phone="+55 (11) 97777-6666",
        opted_in=True,
    )
    await _create_cart(db_session, abandoned_store, product, variant, minutes_ago=10)
    await _create_cart(
        db_session, abandoned_store, product, variant, minutes_ago=45, with_item=False
    )
    await _create_cart(
        db_session,
        abandoned_store,
        product,
        variant,
        minutes_ago=45,
        customer_email="optout@example.com",
        customer_phone="11900001111",
        opted_in=False,
    )

    other_store = await _create_store(db_session, "OtherAbandoned")
    other_product, other_variant = await _create_product(db_session, other_store)
    await _create_cart(db_session, other_store, other_product, other_variant, minutes_ago=45)

    async with AsyncClient(
        transport=ASGITransport(app=app), base_url="https://admin.test"
    ) as client:
        response = await client.get(
            "/api/v1/admin/carts/abandoned",
            headers={"X-Store-Slug": abandoned_store.slug, "Origin": "https://loja.test"},
        )

    assert response.status_code == 200, response.text
    carts = response.json()["data"]
    assert [cart["id"] for cart in carts] == [str(abandoned_cart.id)]
    cart = carts[0]
    assert cart["item_count"] == 1
    assert cart["total"] == 120.0
    assert cart["customer"] == {
        "name": "Maria Zap",
        "email": "maria@example.com",
        "phone": "+55 (11) 97777-6666",
        "source": "checkout_session",
        "whatsapp_opt_in": True,
    }
    assert cart["items"][0]["product_name"] == "Tênis Brasil"
    assert cart["checkout_url"] == f"https://loja.test/checkout/{abandoned_cart.id}?source=whatsapp"
    assert "Maria Zap" in cart["message"]
    assert "https://loja.test/checkout/" in cart["message"]
    assert cart["whatsapp_url"].startswith("https://wa.me/5511977776666?text=")


async def test_abandoned_cart_contact_marker_is_idempotent_and_hides_from_default_list(
    db_session: AsyncSession,
    abandoned_store: Store,
    abandoned_admin_overrides,
) -> None:
    product, variant = await _create_product(db_session, abandoned_store)
    cart = await _create_cart(db_session, abandoned_store, product, variant, minutes_ago=60)

    async with AsyncClient(
        transport=ASGITransport(app=app), base_url="https://admin.test"
    ) as client:
        mark_response = await client.patch(
            f"/api/v1/admin/carts/abandoned/{cart.id}/contacted",
            headers={"X-Store-Slug": abandoned_store.slug},
        )
        assert mark_response.status_code == 200, mark_response.text
        first_contacted_at = mark_response.json()["data"]["contacted_at"]

        second_response = await client.patch(
            f"/api/v1/admin/carts/abandoned/{cart.id}/contacted",
            headers={"X-Store-Slug": abandoned_store.slug},
        )
        assert second_response.status_code == 200, second_response.text
        assert second_response.json()["data"]["contacted_at"] == first_contacted_at

        after_contact = await client.get(
            "/api/v1/admin/carts/abandoned",
            headers={"X-Store-Slug": abandoned_store.slug},
        )
        assert after_contact.status_code == 200, after_contact.text
        assert after_contact.json()["data"] == []

        visible_when_requested = await client.get(
            "/api/v1/admin/carts/abandoned?include_contacted=true",
            headers={"X-Store-Slug": abandoned_store.slug},
        )
        assert visible_when_requested.status_code == 200, visible_when_requested.text
        assert visible_when_requested.json()["data"][0]["contacted_at"] == first_contacted_at


async def test_abandoned_cart_contact_marker_is_store_scoped(
    db_session: AsyncSession,
    abandoned_store: Store,
    abandoned_admin_overrides,
) -> None:
    other_store = await _create_store(db_session, "ScopedOther")
    product, variant = await _create_product(db_session, other_store)
    cart = await _create_cart(db_session, other_store, product, variant, minutes_ago=60)

    async with AsyncClient(
        transport=ASGITransport(app=app), base_url="https://admin.test"
    ) as client:
        response = await client.patch(
            f"/api/v1/admin/carts/abandoned/{cart.id}/contacted",
            headers={"X-Store-Slug": abandoned_store.slug},
        )

    assert response.status_code == 404, response.text
