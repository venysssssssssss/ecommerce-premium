"""Sprint 02 §2 gate: checkout shows real freight (cost + prazo ≠ 0) for a CEP.

Drives the public cart shipping endpoint end-to-end against the deterministic
provider (test env) and asserts the quote is persisted on the cart, plus the
server-side CEP lookup endpoint.
"""

from __future__ import annotations

from decimal import Decimal
from uuid import uuid4

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from apps.api.src.infrastructure.db.models import (
    Cart,
    CartItem,
    Product,
    ProductVariant,
    Store,
    Tenant,
)
from apps.api.src.main import app


async def _seed_cart(db_session: AsyncSession) -> tuple[Store, Cart]:
    tenant = Tenant(id=uuid4(), name="Frete Tenant", slug=f"frete-{uuid4().hex[:8]}")
    db_session.add(tenant)
    await db_session.flush()

    store = Store(
        id=uuid4(),
        tenant_id=tenant.id,
        name="Frete Store",
        slug=f"frete-store-{uuid4().hex[:8]}",
        is_active=True,
    )
    db_session.add(store)
    await db_session.flush()

    product = Product(
        id=uuid4(),
        store_id=store.id,
        name="Produto frete",
        slug=f"produto-frete-{uuid4().hex[:8]}",
        status="published",
    )
    db_session.add(product)
    await db_session.flush()

    variant = ProductVariant(
        id=uuid4(),
        product_id=product.id,
        store_id=store.id,
        sku=f"FRETE-{uuid4().hex[:8]}",
        name="Default",
        price=Decimal("100.00"),
        weight_grams=800,
        is_active=True,
    )
    db_session.add(variant)
    await db_session.flush()

    cart = Cart(id=uuid4(), store_id=store.id, subtotal=Decimal("200.00"), total=Decimal("200.00"))
    db_session.add(cart)
    await db_session.flush()

    db_session.add(
        CartItem(
            id=uuid4(),
            cart_id=cart.id,
            variant_id=variant.id,
            product_id=product.id,
            product_name=product.name,
            sku=variant.sku,
            quantity=2,
            unit_price=Decimal("100.00"),
            total_price=Decimal("200.00"),
        )
    )
    await db_session.commit()
    return store, cart


@pytest.mark.asyncio
async def test_cart_shipping_returns_real_quote_and_persists(db_session: AsyncSession) -> None:
    store, cart = await _seed_cart(db_session)

    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="http://test",
        headers={"X-Store-Slug": store.slug, "X-Requested-With": "XMLHttpRequest"},
    ) as client:
        resp = await client.post(
            f"/api/v1/cart/{cart.id}/shipping", json={"zip_code": "20040-002"}
        )

    assert resp.status_code == 200, resp.text
    data = resp.json()["data"]
    assert data["shipping_options"], "expected at least one freight option"
    assert data["shipping_cost"] > 0
    assert data["shipping_days"] > 0
    assert data["shipping_service"]

    # Persisted on the cart.
    row = (
        await db_session.execute(
            select(Cart.shipping_cost, Cart.shipping_days).where(Cart.id == cart.id)
        )
    ).one()
    assert float(row[0]) > 0
    assert row[1] > 0


@pytest.mark.asyncio
async def test_cart_shipping_rejects_invalid_cep(db_session: AsyncSession) -> None:
    store, cart = await _seed_cart(db_session)
    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="http://test",
        headers={"X-Store-Slug": store.slug, "X-Requested-With": "XMLHttpRequest"},
    ) as client:
        resp = await client.post(f"/api/v1/cart/{cart.id}/shipping", json={"zip_code": "123"})
    assert resp.status_code == 422


@pytest.mark.asyncio
async def test_cep_lookup_endpoint(db_session: AsyncSession) -> None:
    store, _ = await _seed_cart(db_session)
    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="http://test",
        headers={"X-Store-Slug": store.slug},
    ) as client:
        resp = await client.get("/api/v1/public/cep/01001-000")
    assert resp.status_code == 200, resp.text
    addr = resp.json()["data"]
    assert addr["cep"] == "01001000"
    assert addr["state"]
