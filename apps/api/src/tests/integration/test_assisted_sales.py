from __future__ import annotations

import json
from decimal import Decimal
from uuid import uuid4

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from apps.api.src.api.v1.dependencies.auth import _require_store_access_proxy, require_auth
from apps.api.src.infrastructure.db.models import (
    InventoryLevel,
    Order,
    OrderPayment,
    Product,
    ProductVariant,
    StockLocation,
    StockReservation,
    Store,
    Tenant,
    User,
)
from apps.api.src.main import app


def _settings() -> str:
    return json.dumps({"whatsapp_enabled": True, "whatsapp_number": "+55 11 97777-0000"})


@pytest.fixture
async def assisted_sale_seed(db_session: AsyncSession) -> tuple[Store, ProductVariant]:
    tenant = Tenant(id=uuid4(), name="Assisted Tenant", slug=f"assisted-{uuid4().hex[:8]}")
    db_session.add(tenant)
    await db_session.flush()

    store = Store(
        id=uuid4(),
        tenant_id=tenant.id,
        name="Loja Assistida",
        slug=f"assisted-store-{uuid4().hex[:8]}",
        settings=_settings(),
        is_active=True,
    )
    db_session.add(store)
    await db_session.flush()

    product = Product(
        id=uuid4(),
        store_id=store.id,
        name="Produto Assistido",
        slug=f"produto-assistido-{uuid4().hex[:8]}",
        status="published",
    )
    db_session.add(product)
    await db_session.flush()

    variant = ProductVariant(
        id=uuid4(),
        product_id=product.id,
        store_id=store.id,
        sku=f"ASSIST-{uuid4().hex[:8]}",
        name="Default",
        price=Decimal("199.90"),
        is_active=True,
    )
    db_session.add(variant)
    await db_session.flush()

    location = StockLocation(
        id=uuid4(),
        store_id=store.id,
        name="Loja Principal",
        code=f"AS-{uuid4().hex[:8]}",
        is_active=True,
    )
    db_session.add(location)
    await db_session.flush()

    db_session.add(
        InventoryLevel(
            id=uuid4(),
            variant_id=variant.id,
            location_id=location.id,
            quantity=3,
            reserved_quantity=0,
        )
    )
    await db_session.commit()
    return store, variant


@pytest.fixture
def assisted_sale_admin_overrides(assisted_sale_seed: tuple[Store, ProductVariant]):
    store, _variant = assisted_sale_seed
    admin = User(
        id=uuid4(),
        name="Assisted Admin",
        email=f"assisted-admin-{uuid4().hex[:8]}@example.com",
        hashed_password="not-used",
        role="admin",
        is_platform_admin=True,
        is_active=True,
    )

    async def override_require_auth() -> User:
        return admin

    async def override_store_access() -> Store:
        return store

    app.dependency_overrides[require_auth] = override_require_auth
    app.dependency_overrides[_require_store_access_proxy] = override_store_access
    yield
    app.dependency_overrides.clear()


async def test_assisted_sale_creates_pix_order_reserves_stock_and_returns_whatsapp_message(
    db_session: AsyncSession,
    assisted_sale_seed: tuple[Store, ProductVariant],
    assisted_sale_admin_overrides,
) -> None:
    store, variant = assisted_sale_seed

    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="https://admin.test",
    ) as client:
        response = await client.post(
            "/api/v1/admin/assisted-sales",
            headers={"X-Store-Slug": store.slug, "Origin": "https://admin.test"},
            json={
                "customer": {
                    "name": "Maria WhatsApp",
                    "phone": "11999998888",
                    "email": "maria@example.com",
                },
                "items": [{"variant_id": str(variant.id), "quantity": 2}],
                "shipping_method": "store_pickup",
                "payment_method": "pix",
            },
        )

    assert response.status_code == 200, response.text
    payload = response.json()["data"]
    assert payload["event"] == "assisted_sale.created"
    assert payload["order_id"]
    assert payload["pix_code"]
    assert payload["payment_status"] == "pending"
    assert payload["whatsapp_url"].startswith("https://wa.me/5511999998888")
    assert "Pix copia e cola" in payload["message"]
    assert payload["payment_link"].startswith("https://admin.test/pedido/")

    order = (
        await db_session.execute(select(Order).where(Order.id == payload["order_id"]))
    ).scalar_one()
    assert order.store_id == store.id
    assert order.customer_phone == "11999998888"
    assert order.status == "pending_payment"

    payment = (
        await db_session.execute(select(OrderPayment).where(OrderPayment.order_id == order.id))
    ).scalar_one()
    assert payment.method == "pix"
    assert payment.pix_code

    stock = (
        await db_session.execute(
            select(InventoryLevel).where(InventoryLevel.variant_id == variant.id)
        )
    ).scalar_one()
    assert stock.reserved_quantity == 2

    reservation = (
        await db_session.execute(
            select(StockReservation).where(StockReservation.order_id == order.id)
        )
    ).scalar_one()
    assert reservation.variant_id == variant.id
    assert reservation.quantity == 2
    assert reservation.expires_at > reservation.reserved_at
    assert payment.provider == "fake"


async def test_assisted_sale_rejects_insufficient_stock(
    assisted_sale_seed: tuple[Store, ProductVariant],
    assisted_sale_admin_overrides,
) -> None:
    store, variant = assisted_sale_seed

    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="https://admin.test",
    ) as client:
        response = await client.post(
            "/api/v1/admin/assisted-sales",
            headers={"X-Store-Slug": store.slug},
            json={
                "customer": {"name": "Maria WhatsApp", "phone": "11999998888"},
                "items": [{"variant_id": str(variant.id), "quantity": 4}],
                "payment_method": "pix",
            },
        )

    assert response.status_code == 409
    assert "Estoque insuficiente" in response.json()["detail"]
