from __future__ import annotations

from uuid import uuid4

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from apps.api.src.api.v1.dependencies.auth import _require_store_access_proxy, require_auth
from apps.api.src.infrastructure.db.models import Store, Tenant, User
from apps.api.src.main import app


class FakeCatalogCache:
    def __init__(self) -> None:
        self.invalidated: list[str] = []
        self.set_calls: list[tuple[str, dict, dict, int]] = []

    async def get(self, store_slug: str, filters: dict) -> dict | None:
        return None

    async def set(self, store_slug: str, filters: dict, data: dict, ttl: int = 300) -> None:
        self.set_calls.append((store_slug, filters, data, ttl))

    async def invalidate(self, store_slug: str) -> None:
        self.invalidated.append(store_slug)


@pytest.fixture
async def admin_store(db_session: AsyncSession) -> Store:
    tenant = Tenant(id=uuid4(), name="S11 Tenant", slug=f"s11-tenant-{uuid4().hex[:8]}")
    db_session.add(tenant)
    await db_session.flush()

    store = Store(
        id=uuid4(),
        tenant_id=tenant.id,
        name="S11 Store",
        slug=f"s11-store-{uuid4().hex[:8]}",
        is_active=True,
    )
    db_session.add(store)
    await db_session.commit()
    return store


@pytest.fixture
async def admin_overrides(admin_store: Store, db_session: AsyncSession):
    admin = User(
        id=uuid4(),
        name="S11 Admin",
        email=f"s11-admin-{uuid4().hex[:8]}@example.com",
        hashed_password="not-used",
        role="admin",
        is_platform_admin=True,
        is_active=True,
    )
    # Persisted: audit logs FK now requires a real users row.
    db_session.add(admin)
    await db_session.commit()

    async def override_require_auth() -> User:
        return admin

    async def override_store_access() -> Store:
        return admin_store

    app.dependency_overrides[require_auth] = override_require_auth
    app.dependency_overrides[_require_store_access_proxy] = override_store_access
    yield
    app.dependency_overrides.clear()


async def test_admin_created_product_is_public_for_same_store_with_stock_and_cache_scope(
    admin_store: Store,
    admin_overrides,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Admin product creation must update the same public store seen by storefront."""
    from apps.api.src.api.v1.admin import products as admin_products
    from apps.api.src.api.v1.public import catalog as public_catalog

    fake_cache = FakeCatalogCache()
    monkeypatch.setattr(admin_products, "catalog_cache", fake_cache)
    monkeypatch.setattr(public_catalog, "catalog_cache", fake_cache)

    product_slug = f"s11-public-product-{uuid4().hex[:8]}"
    sku = f"S11-{uuid4().hex[:8]}"

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        create_response = await client.post(
            "/api/v1/admin/products",
            headers={"X-Store-Slug": admin_store.slug},
            json={
                "name": "S11 Public Product",
                "slug": product_slug,
                "status": "published",
                "short_description": "Created in admin and visible in public catalog.",
                "variants": [
                    {
                        "sku": sku,
                        "name": "Default",
                        "price": 199.9,
                        "stock_quantity": 7,
                    }
                ],
            },
        )

        assert create_response.status_code == 200, create_response.text
        assert create_response.json()["data"]["slug"] == product_slug

        public_detail = await client.get(
            f"/api/v1/public/products/{product_slug}",
            headers={"X-Store-Slug": admin_store.slug},
        )

        assert public_detail.status_code == 200, public_detail.text
        product = public_detail.json()["data"]
        assert product["name"] == "S11 Public Product"
        assert product["slug"] == product_slug
        assert product["status"] == "published"
        assert product["total_stock"] == 7

        public_list = await client.get(
            "/api/v1/public/products",
            headers={"X-Store-Slug": admin_store.slug},
            params={"q": "S11 Public Product"},
        )

        assert public_list.status_code == 200, public_list.text
        listed_slugs = [item["slug"] for item in public_list.json()["data"]]
        assert product_slug in listed_slugs

    assert fake_cache.invalidated == [admin_store.slug]
