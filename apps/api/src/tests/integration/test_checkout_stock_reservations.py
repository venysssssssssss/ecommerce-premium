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
    InventoryLevel,
    OutboxEvent,
    Product,
    ProductVariant,
    StockLocation,
    StockReservation,
    Store,
    Tenant,
)
from apps.api.src.main import app


@pytest.fixture
async def checkout_stock_seed(db_session: AsyncSession) -> tuple[Store, ProductVariant, Cart]:
    tenant = Tenant(id=uuid4(), name="Checkout Stock Tenant", slug=f"checkout-{uuid4().hex[:8]}")
    db_session.add(tenant)
    await db_session.flush()

    store = Store(
        id=uuid4(),
        tenant_id=tenant.id,
        name="Checkout Stock Store",
        slug=f"checkout-stock-{uuid4().hex[:8]}",
        is_active=True,
    )
    db_session.add(store)
    await db_session.flush()

    product = Product(
        id=uuid4(),
        store_id=store.id,
        name="Produto com reserva",
        slug=f"produto-reserva-{uuid4().hex[:8]}",
        status="published",
    )
    db_session.add(product)
    await db_session.flush()

    variant = ProductVariant(
        id=uuid4(),
        product_id=product.id,
        store_id=store.id,
        sku=f"RSV-{uuid4().hex[:8]}",
        name="Default",
        price=Decimal("100.00"),
        is_active=True,
    )
    db_session.add(variant)
    await db_session.flush()

    location = StockLocation(
        id=uuid4(),
        store_id=store.id,
        name="Principal",
        code=f"LOC-{uuid4().hex[:8]}",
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
    await db_session.flush()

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
            quantity=2,
            unit_price=Decimal("50.00"),
            total_price=Decimal("100.00"),
            image_url="",
        )
    )
    await db_session.commit()
    return store, variant, cart


@pytest.mark.asyncio
async def test_pix_checkout_creates_expiring_stock_reservation(
    db_session: AsyncSession,
    checkout_stock_seed: tuple[Store, ProductVariant, Cart],
) -> None:
    store, variant, cart = checkout_stock_seed

    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="https://storefront.test",
        headers={"X-Store-Slug": store.slug, "X-Requested-With": "XMLHttpRequest"},
    ) as client:
        response = await client.post(
            f"/api/v1/checkout/{cart.id}/complete",
            json={"method": "pix"},
        )

    assert response.status_code == 200, response.text

    stock = (
        await db_session.execute(
            select(InventoryLevel).where(InventoryLevel.variant_id == variant.id)
        )
    ).scalar_one()
    assert stock.reserved_quantity == 2

    reservation = (
        await db_session.execute(
            select(StockReservation).where(StockReservation.variant_id == variant.id)
        )
    ).scalar_one_or_none()
    assert reservation is not None
    assert reservation.cart_id == cart.id
    assert reservation.quantity == 2
    assert reservation.expires_at > reservation.reserved_at

    outbox = (
        await db_session.execute(
            select(OutboxEvent).where(OutboxEvent.aggregate_type == "order")
        )
    ).scalar_one()
    assert outbox.event_type == "order_created"
