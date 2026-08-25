from __future__ import annotations

from datetime import UTC, datetime, timedelta
from decimal import Decimal
from uuid import uuid4

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from apps.api.src.api.v1.dependencies.auth import _require_store_access_proxy, require_auth
from apps.api.src.infrastructure.db.models import (
    Cart,
    CartItem,
    InventoryLevel,
    Order,
    Product,
    ProductVariant,
    Promotion,
    StockLocation,
    Store,
    Tenant,
    User,
)
from apps.api.src.main import app


@pytest.fixture
async def flash_pix_seed(db_session: AsyncSession) -> tuple[Store, Product, ProductVariant]:
    tenant = Tenant(id=uuid4(), name="Flash Pix Tenant", slug=f"flash-pix-{uuid4().hex[:8]}")
    db_session.add(tenant)
    await db_session.flush()

    store = Store(
        id=uuid4(),
        tenant_id=tenant.id,
        name="Loja Pix Relâmpago",
        slug=f"flash-pix-store-{uuid4().hex[:8]}",
        is_active=True,
    )
    db_session.add(store)
    await db_session.flush()

    product = Product(
        id=uuid4(),
        store_id=store.id,
        name="Produto Pix Relâmpago",
        slug=f"produto-pix-relampago-{uuid4().hex[:8]}",
        status="published",
    )
    db_session.add(product)
    await db_session.flush()

    variant = ProductVariant(
        id=uuid4(),
        product_id=product.id,
        store_id=store.id,
        sku=f"PIX-{uuid4().hex[:8]}",
        name="Default",
        price=Decimal("100.00"),
        is_active=True,
    )
    db_session.add(variant)
    await db_session.flush()

    location = StockLocation(
        id=uuid4(),
        store_id=store.id,
        name="Loja Principal",
        code=f"PIX-{uuid4().hex[:8]}",
        is_active=True,
    )
    db_session.add(location)
    await db_session.flush()

    db_session.add(
        InventoryLevel(
            id=uuid4(),
            variant_id=variant.id,
            location_id=location.id,
            quantity=10,
            reserved_quantity=0,
        )
    )
    await db_session.commit()
    return store, product, variant


@pytest.fixture
async def flash_pix_admin_overrides(
    db_session: AsyncSession,
    flash_pix_seed: tuple[Store, Product, ProductVariant],
):
    store, _product, _variant = flash_pix_seed
    admin = User(
        id=uuid4(),
        name="Admin Flash Pix",
        email=f"admin-flash-{uuid4().hex[:8]}@example.com",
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
        return store

    app.dependency_overrides[require_auth] = override_require_auth
    app.dependency_overrides[_require_store_access_proxy] = override_store_access
    yield
    app.dependency_overrides.clear()


async def _create_cart(
    db_session: AsyncSession,
    store: Store,
    product: Product,
    variant: ProductVariant,
) -> Cart:
    cart = Cart(
        id=uuid4(),
        store_id=store.id,
        session_id=f"session-{uuid4().hex[:8]}",
        subtotal=Decimal("100.00"),
        total=Decimal("100.00"),
    )
    db_session.add(cart)
    await db_session.flush()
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
            unit_price=Decimal("100.00"),
            total_price=Decimal("100.00"),
            image_url="",
        )
    )
    await db_session.commit()
    return cart


async def test_flash_pix_campaign_creates_promotion_and_public_badge(
    db_session: AsyncSession,
    flash_pix_seed: tuple[Store, Product, ProductVariant],
    flash_pix_admin_overrides,
) -> None:
    store, product, _variant = flash_pix_seed

    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="https://admin.test",
    ) as client:
        response = await client.post(
            "/api/v1/admin/campaigns/flash-pix",
            headers={"X-Store-Slug": store.slug, "Origin": "https://admin.test"},
            json={
                "name": "Pix Relâmpago 10%",
                "product_ids": [str(product.id)],
                "discount_percent": 10,
                "duration_hours": 6,
            },
        )
        assert response.status_code == 200, response.text
        payload = response.json()["data"]
        assert payload["type"] == "flash_pix"
        assert payload["campaign_link"] == "https://admin.test/produtos?campaign=PIXRELAMPAGO"
        assert "Pix Relâmpago" in payload["whatsapp_message"]

        promo = (
            await db_session.execute(select(Promotion).where(Promotion.id == payload["id"]))
        ).scalar_one()
        assert promo.type == "flash_pix"
        assert promo.eligible_product_ids == str(product.id)
        assert promo.ends_at > promo.starts_at

        public_detail = await client.get(
            f"/api/v1/public/products/{product.slug}",
            headers={"X-Store-Slug": store.slug},
        )
        assert public_detail.status_code == 200, public_detail.text
        flash = public_detail.json()["data"]["flash_pix"]
        assert flash["discount_percent"] == 10
        assert flash["discounted_price"] == 90.0
        assert flash["ends_at"] == promo.ends_at.isoformat()


async def test_flash_pix_discount_applies_only_to_pix_checkout(
    db_session: AsyncSession,
    flash_pix_seed: tuple[Store, Product, ProductVariant],
    flash_pix_admin_overrides,
) -> None:
    store, product, variant = flash_pix_seed

    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="https://admin.test",
    ) as client:
        create_response = await client.post(
            "/api/v1/admin/campaigns/flash-pix",
            headers={"X-Store-Slug": store.slug, "Origin": "https://admin.test"},
            json={
                "name": "Pix Relâmpago 10%",
                "product_ids": [str(product.id)],
                "discount_percent": 10,
                "duration_hours": 6,
            },
        )
        assert create_response.status_code == 200, create_response.text

        pix_cart = await _create_cart(db_session, store, product, variant)
        card_cart = await _create_cart(db_session, store, product, variant)

        pix_response = await client.post(
            f"/api/v1/checkout/{pix_cart.id}/complete",
            headers={"X-Store-Slug": store.slug, "Idempotency-Key": f"pix-{uuid4().hex}"},
            json={"method": "pix"},
        )
        assert pix_response.status_code == 200, pix_response.text
        assert pix_response.json()["data"]["total"] == 90.0

        pix_order = (
            await db_session.execute(
                select(Order).where(Order.id == pix_response.json()["data"]["order_id"])
            )
        ).scalar_one()
        assert float(pix_order.discount) == 10.0
        assert pix_order.coupon_code == "PIXRELAMPAGO"

        card_response = await client.post(
            f"/api/v1/checkout/{card_cart.id}/complete",
            headers={"X-Store-Slug": store.slug, "Idempotency-Key": f"card-{uuid4().hex}"},
            json={"method": "credit_card"},
        )
        assert card_response.status_code == 200, card_response.text
        assert card_response.json()["data"]["total"] == 100.0

        card_order = (
            await db_session.execute(
                select(Order).where(Order.id == card_response.json()["data"]["order_id"])
            )
        ).scalar_one()
        assert float(card_order.discount) == 0.0
        assert card_order.coupon_code == ""

async def test_expired_flash_pix_campaign_is_ignored_without_manual_cleanup(
    db_session: AsyncSession,
    flash_pix_seed: tuple[Store, Product, ProductVariant],
    flash_pix_admin_overrides,
) -> None:
    store, product, variant = flash_pix_seed
    now = datetime.now(UTC)
    expired = Promotion(
        id=uuid4(),
        store_id=store.id,
        name="Pix Relâmpago expirado",
        description="Campanha expirada deve ser ignorada automaticamente.",
        type="flash_pix",
        discount_value=Decimal("15.00"),
        coupon_code="PIXRELAMPAGO",
        starts_at=now - timedelta(hours=2),
        ends_at=now - timedelta(hours=1),
        is_active=True,
        priority=100,
        stackable=False,
        eligible_product_ids=str(product.id),
    )
    db_session.add(expired)
    await db_session.commit()

    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="https://admin.test",
    ) as client:
        public_detail = await client.get(
            f"/api/v1/public/products/{product.slug}",
            headers={"X-Store-Slug": store.slug},
        )
        assert public_detail.status_code == 200, public_detail.text
        assert public_detail.json()["data"]["flash_pix"] is None

        cart = await _create_cart(db_session, store, product, variant)
        pix_response = await client.post(
            f"/api/v1/checkout/{cart.id}/complete",
            headers={"X-Store-Slug": store.slug, "Idempotency-Key": f"expired-{uuid4().hex}"},
            json={"method": "pix"},
        )
        assert pix_response.status_code == 200, pix_response.text
        assert pix_response.json()["data"]["total"] == 100.0

        order = (
            await db_session.execute(
                select(Order).where(Order.id == pix_response.json()["data"]["order_id"])
            )
        ).scalar_one()
        assert float(order.discount) == 0.0
        assert order.coupon_code == ""

