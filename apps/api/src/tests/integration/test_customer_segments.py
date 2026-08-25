from __future__ import annotations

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
    Category,
    CheckoutSession,
    CustomerConsent,
    Order,
    OrderItem,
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
        is_active=True,
    )
    db_session.add(store)
    await db_session.commit()
    return store


@pytest.fixture
async def segments_store(db_session: AsyncSession) -> Store:
    return await _create_store(db_session, "Segments")


@pytest.fixture
async def segments_admin_overrides(db_session: AsyncSession, segments_store: Store):
    admin = User(
        id=uuid4(),
        name="Admin Segments",
        email=f"admin-segments-{uuid4().hex[:8]}@example.com",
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
        return segments_store

    app.dependency_overrides[require_auth] = override_require_auth
    app.dependency_overrides[_require_store_access_proxy] = override_store_access
    yield
    app.dependency_overrides.clear()


async def _create_category_product(
    db_session: AsyncSession,
    store: Store,
    category_name: str,
) -> tuple[Category, ProductVariant]:
    category = Category(
        id=uuid4(),
        store_id=store.id,
        name=category_name,
        slug=f"{category_name.lower()}-{uuid4().hex[:8]}",
        is_active=True,
    )
    db_session.add(category)
    await db_session.flush()
    product = Product(
        id=uuid4(),
        store_id=store.id,
        category_id=category.id,
        name=f"Produto {category_name}",
        slug=f"produto-{category_name.lower()}-{uuid4().hex[:8]}",
        status="published",
    )
    db_session.add(product)
    await db_session.flush()
    variant = ProductVariant(
        id=uuid4(),
        product_id=product.id,
        store_id=store.id,
        sku=f"SEG-{uuid4().hex[:8]}",
        name="Default",
        price=Decimal("100.00"),
        is_active=True,
    )
    db_session.add(variant)
    await db_session.commit()
    return category, variant


async def _create_order(
    db_session: AsyncSession,
    store: Store,
    variant: ProductVariant,
    *,
    email: str,
    name: str,
    phone: str,
    total: Decimal,
    days_ago: int,
) -> Order:
    order = Order(
        id=uuid4(),
        store_id=store.id,
        order_number=f"SEG-{uuid4().hex[:8]}",
        customer_name=name,
        customer_email=email,
        customer_phone=phone,
        status="paid",
        subtotal=total,
        total=total,
        shipping_method="store_pickup",
        created_at=datetime.now(UTC) - timedelta(days=days_ago),
    )
    db_session.add(order)
    await db_session.flush()
    db_session.add(
        OrderItem(
            id=uuid4(),
            order_id=order.id,
            variant_id=variant.id,
            product_name="Produto Segmento",
            variant_name="Default",
            sku=variant.sku,
            quantity=1,
            unit_price=total,
            total_price=total,
        )
    )
    await db_session.commit()
    return order


async def _create_abandoned_cart(
    db_session: AsyncSession,
    store: Store,
    variant: ProductVariant,
    *,
    email: str,
    phone: str,
) -> None:
    updated_at = datetime.now(UTC) - timedelta(minutes=45)
    cart = Cart(
        id=uuid4(),
        store_id=store.id,
        session_id=f"seg-cart-{uuid4().hex[:8]}",
        subtotal=Decimal("100.00"),
        total=Decimal("100.00"),
        created_at=updated_at - timedelta(minutes=5),
        updated_at=updated_at,
    )
    db_session.add(cart)
    await db_session.flush()
    db_session.add(
        CartItem(
            id=uuid4(),
            cart_id=cart.id,
            variant_id=variant.id,
            product_name="Produto Carrinho",
            variant_name="Default",
            sku=variant.sku,
            quantity=1,
            unit_price=Decimal("100.00"),
            total_price=Decimal("100.00"),
            image_url="",
        )
    )
    db_session.add(
        CheckoutSession(
            id=uuid4(),
            cart_id=cart.id,
            customer_name="Cliente Carrinho",
            customer_email=email,
            customer_phone=phone,
            status="started",
            created_at=updated_at,
        )
    )
    db_session.add(
        CustomerConsent(
            id=uuid4(),
            store_id=store.id,
            email=email,
            phone=phone,
            channel="whatsapp",
            opted_in=True,
            source="checkout",
        )
    )
    await db_session.commit()


@pytest.fixture
async def segment_seed(db_session: AsyncSession, segments_store: Store) -> tuple[Store, Category]:
    category, variant = await _create_category_product(db_session, segments_store, "Moda")
    _other_category, other_variant = await _create_category_product(
        db_session, segments_store, "Casa"
    )

    await _create_order(
        db_session,
        segments_store,
        variant,
        email="novo@example.com",
        name="Cliente Novo",
        phone="11911110000",
        total=Decimal("120.00"),
        days_ago=5,
    )
    await _create_order(
        db_session,
        segments_store,
        variant,
        email="vip@example.com",
        name="Cliente VIP",
        phone="11922220000",
        total=Decimal("350.00"),
        days_ago=4,
    )
    await _create_order(
        db_session,
        segments_store,
        variant,
        email="vip@example.com",
        name="Cliente VIP",
        phone="11922220000",
        total=Decimal("400.00"),
        days_ago=2,
    )
    await _create_order(
        db_session,
        segments_store,
        other_variant,
        email="inativo30@example.com",
        name="Cliente Inativo 30",
        phone="11933330000",
        total=Decimal("90.00"),
        days_ago=45,
    )
    await _create_order(
        db_session,
        segments_store,
        other_variant,
        email="inativo90@example.com",
        name="Cliente Inativo 90",
        phone="11944440000",
        total=Decimal("80.00"),
        days_ago=100,
    )
    await _create_abandoned_cart(
        db_session,
        segments_store,
        variant,
        email="carrinho@example.com",
        phone="+55 (11) 95555-0000",
    )

    db_session.add(
        CustomerConsent(
            id=uuid4(),
            store_id=segments_store.id,
            email="vip@example.com",
            phone="11922220000",
            channel="whatsapp",
            opted_in=True,
            source="checkout",
        )
    )

    other_store = await _create_store(db_session, "OtherSegments")
    _other_cat, other_store_variant = await _create_category_product(
        db_session, other_store, "Moda"
    )
    await _create_order(
        db_session,
        other_store,
        other_store_variant,
        email="outro@example.com",
        name="Outro Tenant",
        phone="11999999999",
        total=Decimal("999.00"),
        days_ago=1,
    )
    await db_session.commit()
    return segments_store, category


async def test_customer_segments_counts_are_store_scoped_and_deterministic(
    segment_seed: tuple[Store, Category],
    segments_admin_overrides,
) -> None:
    store, category = segment_seed

    async with AsyncClient(
        transport=ASGITransport(app=app), base_url="https://admin.test"
    ) as client:
        response = await client.get(
            "/api/v1/admin/customers/segments",
            headers={"X-Store-Slug": store.slug},
        )

    assert response.status_code == 200, response.text
    payload = response.json()["data"]
    segments = {item["key"]: item for item in payload["segments"]}
    assert segments["new"]["count"] == 2
    assert segments["recurring"]["count"] == 1
    assert segments["vip"]["count"] == 1
    assert segments["inactive_30"]["count"] == 2
    assert segments["inactive_60"]["count"] == 1
    assert segments["inactive_90"]["count"] == 1
    assert segments["abandoned_cart"]["count"] == 1
    assert segments["opt_in_whatsapp"]["count"] == 1
    assert payload["vip_min_spent"] == 500.0
    category_counts = {item["id"]: item for item in payload["categories"]}
    assert category_counts[str(category.id)]["name"] == "Moda"
    assert category_counts[str(category.id)]["count"] == 2


async def test_customer_list_filters_segments_and_keeps_ltv_fields(
    segment_seed: tuple[Store, Category],
    segments_admin_overrides,
) -> None:
    store, category = segment_seed

    async with AsyncClient(
        transport=ASGITransport(app=app), base_url="https://admin.test"
    ) as client:
        vip_response = await client.get(
            "/api/v1/admin/customers",
            params={"segment": "vip"},
            headers={"X-Store-Slug": store.slug},
        )
        category_response = await client.get(
            "/api/v1/admin/customers",
            params={"segment": "category", "category_id": str(category.id)},
            headers={"X-Store-Slug": store.slug},
        )
        opt_in_response = await client.get(
            "/api/v1/admin/customers",
            params={"segment": "opt_in_whatsapp"},
            headers={"X-Store-Slug": store.slug},
        )

    assert vip_response.status_code == 200, vip_response.text
    vip_rows = vip_response.json()["data"]
    assert [row["customer_email"] for row in vip_rows] == ["vip@example.com"]
    assert vip_rows[0]["total_orders"] == 2
    assert vip_rows[0]["total_spent"] == 750.0
    assert vip_rows[0]["last_order_at"]

    assert category_response.status_code == 200, category_response.text
    assert {row["customer_email"] for row in category_response.json()["data"]} == {
        "novo@example.com",
        "vip@example.com",
    }

    assert opt_in_response.status_code == 200, opt_in_response.text
    assert [row["customer_email"] for row in opt_in_response.json()["data"]] == [
        "vip@example.com"
    ]
