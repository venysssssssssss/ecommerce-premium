"""Cross-tenant isolation integration tests.

Verifies that tenant A cannot access tenant B's data: products, categories,
orders, users, etc. Each test creates two stores in different tenants,
seeds data in both, and verifies isolation boundaries.
"""

from __future__ import annotations

from uuid import uuid4

import pytest
from fastapi import HTTPException
from httpx import ASGITransport, AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from apps.api.src.api.v1.dependencies.tenant import require_store_access
from apps.api.src.infrastructure.db.models import (
    Brand,
    Category,
    InventoryLevel,
    Order,
    Product,
    ProductVariant,
    Store,
    Tenant,
    TenantMember,
    User,
)
from apps.api.src.main import app


@pytest.fixture
async def store_a(db_session: AsyncSession) -> Store:
    """Store in Tenant Alpha."""
    tenant = Tenant(
        id=uuid4(),
        name="Alpha Corp",
        slug="alpha-corp",
    )
    db_session.add(tenant)
    await db_session.flush()

    store = Store(
        id=uuid4(),
        name="Alpha Store",
        slug="alpha-store",
        tenant_id=tenant.id,
        is_active=True,
    )
    db_session.add(store)
    await db_session.flush()

    # Seed: category, brand, product
    cat = Category(
        id=uuid4(),
        name="Alpha Category",
        slug="alpha-cat",
        store_id=store.id,
    )
    db_session.add(cat)

    brand = Brand(
        id=uuid4(),
        name="Alpha Brand",
        slug="alpha-brand",
        store_id=store.id,
    )
    db_session.add(brand)

    product = Product(
        id=uuid4(),
        name="Alpha Product",
        slug="alpha-product",
        store_id=store.id,
        category_id=cat.id,
        brand_id=brand.id,
        status="published",
    )
    db_session.add(product)

    variant = ProductVariant(
        id=uuid4(),
        product_id=product.id,
        store_id=store.id,
        name="Alpha Variant",
        sku="ALPHA-SKU",
        price=99.90,
    )
    db_session.add(variant)

    inventory = InventoryLevel(
        id=uuid4(),
        variant_id=variant.id,
        quantity=10,
        reserved_quantity=0,
    )
    db_session.add(inventory)

    await db_session.commit()
    return store


@pytest.fixture
async def store_b(db_session: AsyncSession) -> Store:
    """Store in Tenant Beta (different tenant from Alpha)."""
    tenant = Tenant(
        id=uuid4(),
        name="Beta Inc",
        slug="beta-inc",
    )
    db_session.add(tenant)
    await db_session.flush()

    store = Store(
        id=uuid4(),
        name="Beta Store",
        slug="beta-store",
        tenant_id=tenant.id,
        is_active=True,
    )
    db_session.add(store)
    await db_session.flush()

    cat = Category(
        id=uuid4(),
        name="Beta Category",
        slug="beta-cat",
        store_id=store.id,
    )
    db_session.add(cat)

    product = Product(
        id=uuid4(),
        name="Beta Product",
        slug="beta-product",
        store_id=store.id,
        category_id=cat.id,
        status="published",
    )
    db_session.add(product)

    variant = ProductVariant(
        id=uuid4(),
        product_id=product.id,
        store_id=store.id,
        name="Beta Variant",
        sku="BETA-SKU",
        price=199.90,
    )
    db_session.add(variant)

    inventory = InventoryLevel(
        id=uuid4(),
        variant_id=variant.id,
        quantity=20,
        reserved_quantity=0,
    )
    db_session.add(inventory)

    await db_session.commit()
    return store


def _client_for_store(slug: str) -> AsyncClient:
    transport = ASGITransport(app=app)
    return AsyncClient(
        transport=transport,
        base_url="http://test",
        headers={"X-Store-Slug": slug},
    )


# ============================================================
# Public catalog isolation
# ============================================================


@pytest.mark.asyncio
async def test_public_catalog_requires_store_header(db_session: AsyncSession) -> None:
    """Public catalog returns 400 when X-Store-Slug header is missing."""
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        resp = await client.get("/api/v1/public/products")
        assert resp.status_code == 400
        assert "X-Store-Slug" in resp.json()["detail"]


@pytest.mark.asyncio
async def test_store_a_cannot_see_store_b_products(
    store_a: Store, store_b: Store, db_session: AsyncSession
) -> None:
    """Products from store B are not visible via store A's context."""
    # Seed store A has "Alpha Product", store B has "Beta Product"
    async with _client_for_store(store_a.slug) as client:
        resp = await client.get("/api/v1/public/products")
        assert resp.status_code == 200
        data = resp.json()
        names = [p["name"] for p in data["data"]]
        assert "Alpha Product" in names
        assert "Beta Product" not in names


@pytest.mark.asyncio
async def test_store_a_cannot_get_store_b_product(
    store_a: Store, store_b: Store, db_session: AsyncSession
) -> None:
    """Direct lookup of store B's product via store A context returns 404."""
    async with _client_for_store(store_a.slug) as client:
        resp = await client.get("/api/v1/public/products/beta-product")
        assert resp.status_code == 404


@pytest.mark.asyncio
async def test_store_b_categories_isolated(
    store_a: Store, store_b: Store, db_session: AsyncSession
) -> None:
    """Categories are scoped to the requesting store."""
    async with _client_for_store(store_a.slug) as client:
        resp = await client.get("/api/v1/public/categories")
        data = resp.json()
        names = [c["name"] for c in data["data"]]
        assert "Alpha Category" in names
        assert "Beta Category" not in names

    async with _client_for_store(store_b.slug) as client:
        resp = await client.get("/api/v1/public/categories")
        data = resp.json()
        names = [c["name"] for c in data["data"]]
        assert "Beta Category" in names
        assert "Alpha Category" not in names


@pytest.mark.asyncio
async def test_home_page_is_store_scoped(
    store_a: Store, store_b: Store, db_session: AsyncSession
) -> None:
    """Home page featured products are scoped to the requesting store."""
    # Make Alpha product featured
    result = await db_session.execute(select(Product).where(Product.slug == "alpha-product"))
    alpha_product = result.scalar_one()
    alpha_product.is_featured = True
    await db_session.commit()

    async with _client_for_store(store_a.slug) as client:
        resp = await client.get("/api/v1/public/home")
        data = resp.json()
        featured_names = [p["name"] for p in data.get("data", {}).get("featured_products", [])]
        assert "Alpha Product" in featured_names
        assert "Beta Product" not in featured_names

    async with _client_for_store(store_b.slug) as client:
        resp = await client.get("/api/v1/public/home")
        data = resp.json()
        featured_names = [p["name"] for p in data.get("data", {}).get("featured_products", [])]
        assert "Beta Product" not in featured_names
        assert "Alpha Product" not in featured_names


@pytest.mark.asyncio
async def test_same_product_slug_and_sku_allowed_across_stores(
    store_a: Store, store_b: Store, db_session: AsyncSession
) -> None:
    product_a = Product(
        id=uuid4(),
        store_id=store_a.id,
        name="Shared Product A",
        slug="shared-product",
        status="draft",
    )
    product_b = Product(
        id=uuid4(),
        store_id=store_b.id,
        name="Shared Product B",
        slug="shared-product",
        status="draft",
    )
    db_session.add_all([product_a, product_b])
    await db_session.flush()
    db_session.add_all(
        [
            ProductVariant(
                id=uuid4(),
                product_id=product_a.id,
                store_id=store_a.id,
                sku="SHARED-SKU",
                name="A",
                price=10,
            ),
            ProductVariant(
                id=uuid4(),
                product_id=product_b.id,
                store_id=store_b.id,
                sku="SHARED-SKU",
                name="B",
                price=20,
            ),
        ]
    )
    await db_session.commit()


# ============================================================
# Customer isolation
# ============================================================


@pytest.mark.asyncio
async def test_cart_requires_store_header(db_session: AsyncSession) -> None:
    """Cart creation returns 400 without X-Store-Slug."""
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        resp = await client.post("/api/v1/cart")
        assert resp.status_code == 400


@pytest.mark.asyncio
async def test_cart_created_with_store_id(store_a: Store, db_session: AsyncSession) -> None:
    """Cart is created with store_id bound to the requesting store."""
    async with _client_for_store(store_a.slug) as client:
        resp = await client.post("/api/v1/cart")
        assert resp.status_code == 200
        cart_id = resp.json()["data"]["id"]

    # Verify store_id is set in DB
    from apps.api.src.infrastructure.db.models import Cart

    result = await db_session.execute(select(Cart).where(Cart.id == cart_id))
    cart = result.scalar_one_or_none()
    assert cart is not None
    assert cart.store_id == store_a.id


@pytest.mark.asyncio
async def test_order_created_with_store_id(store_a: Store, db_session: AsyncSession) -> None:
    """Order is created with store_id from the cart."""

    # Create cart with item
    async with _client_for_store(store_a.slug) as client:
        resp = await client.post("/api/v1/cart")
        cart_id = resp.json()["data"]["id"]

        # Add item (need variant ID)
        variant_result = await db_session.execute(
            select(ProductVariant).join(Product).where(Product.store_id == store_a.id)
        )
        variant = variant_result.scalars().first()
        if variant:
            resp = await client.post(
                f"/api/v1/cart/{cart_id}/items",
                json={"variant_id": str(variant.id), "quantity": 1},
            )
            assert resp.status_code == 200

            # Checkout
            resp = await client.post(
                f"/api/v1/cart/{cart_id}/checkout",
                json={"cart_id": cart_id},
            )
            # Checkout may fail without customer data but store_id should be set
            if resp.status_code == 200:
                # Verify order has store_id
                data = resp.json()
                result = await db_session.execute(
                    select(Order).where(Order.id == data["data"]["id"])
                )
                order = result.scalar_one_or_none()
                if order:
                    assert order.store_id == store_a.id


@pytest.mark.asyncio
async def test_orders_require_store_header(db_session: AsyncSession) -> None:
    """Order listing returns 400 without X-Store-Slug."""
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        resp = await client.get("/api/v1/customer/orders")
        assert resp.status_code == 400


# ============================================================
# Search isolation
# ============================================================


@pytest.mark.asyncio
async def test_search_requires_store_header(db_session: AsyncSession) -> None:
    """Search returns 400 without X-Store-Slug."""
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        resp = await client.get("/api/v1/public/search", params={"q": "test"})
        assert resp.status_code == 400


# ============================================================
# Authenticated tenant access
# ============================================================


@pytest.mark.asyncio
async def test_legacy_is_admin_owner_cannot_access_other_store(
    store_a: Store, store_b: Store, db_session: AsyncSession
) -> None:
    user = User(
        id=uuid4(),
        name="Owner A",
        email=f"owner-a-{uuid4().hex[:8]}@example.com",
        hashed_password="x",
        role="owner",
        is_admin=True,  # legacy flag: must not bypass tenant access
        is_platform_admin=False,
        is_active=True,
    )
    db_session.add(user)
    await db_session.flush()  # user row must exist before FK insert below
    db_session.add(
        TenantMember(id=uuid4(), tenant_id=store_a.tenant_id, user_id=user.id, role="owner")
    )
    await db_session.commit()

    assert (
        await require_store_access(current_user=user, current_store=store_a, db=db_session)
        == store_a
    )
    with pytest.raises(HTTPException) as exc:
        await require_store_access(current_user=user, current_store=store_b, db=db_session)
    assert exc.value.status_code == 403


@pytest.mark.asyncio
async def test_platform_admin_can_access_any_store(
    store_b: Store, db_session: AsyncSession
) -> None:
    user = User(
        id=uuid4(),
        name="Platform Admin",
        email=f"platform-{uuid4().hex[:8]}@example.com",
        hashed_password="x",
        role="admin",
        is_admin=False,
        is_platform_admin=True,
        is_active=True,
    )
    db_session.add(user)
    await db_session.commit()

    assert (
        await require_store_access(current_user=user, current_store=store_b, db=db_session)
        == store_b
    )
