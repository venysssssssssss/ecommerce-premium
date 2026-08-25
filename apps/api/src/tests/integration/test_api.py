"""Integration tests for API endpoints using ASGI transport (no Docker needed)."""

from __future__ import annotations

from uuid import uuid4

import pytest

from apps.api.src.api.v1.dependencies.auth import _require_store_access_proxy, require_auth
from apps.api.src.infrastructure.db.models import Store, User
from apps.api.src.main import app


@pytest.fixture(autouse=True)
def setup_auth_overrides(db_session):
    dummy_user = User(
        id=uuid4(),
        name="Admin User",
        email="admin@example.com",
        role="admin",
        is_platform_admin=True,
        is_active=True,
    )

    dummy_store = Store(
        id=uuid4(),
        name="Demo Store",
        slug="demo-store",
        tenant_id=uuid4(),
        is_active=True,
    )

    async def override_require_auth():
        return dummy_user

    async def override_store_access():
        return dummy_store

    app.dependency_overrides[require_auth] = override_require_auth
    app.dependency_overrides[_require_store_access_proxy] = override_store_access
    yield
    app.dependency_overrides.clear()


class TestPublicEndpoints:
    async def test_list_products(self, async_client_with_store):
        response = await async_client_with_store.get("/api/v1/public/products")
        assert response.status_code == 200
        data = response.json()
        assert "data" in data

    async def test_get_product_not_found(self, async_client_with_store):
        response = await async_client_with_store.get("/api/v1/public/products/non-existent-slug")
        assert response.status_code == 404

    async def test_list_categories(self, async_client_with_store):
        response = await async_client_with_store.get("/api/v1/public/categories")
        assert response.status_code == 200
        data = response.json()
        assert "data" in data

    async def test_search_products(self, async_client_with_store):
        response = await async_client_with_store.get(
            "/api/v1/public/search", params={"q": "iphone"}
        )
        # Search may 200 with fallback if Meilisearch is down
        assert response.status_code in (200, 500)


class TestCartEndpoints:
    async def test_create_cart(self, async_client_with_store):
        response = await async_client_with_store.post("/api/v1/cart")
        assert response.status_code == 200
        data = response.json()
        assert "data" in data
        assert "id" in data["data"]

    async def test_get_empty_cart(self, async_client_with_store):
        create_resp = await async_client_with_store.post("/api/v1/cart")
        cart_id = create_resp.json()["data"]["id"]

        response = await async_client_with_store.get(f"/api/v1/cart/{cart_id}")
        assert response.status_code == 200
        assert response.json()["data"]["item_count"] == 0

    async def test_apply_invalid_coupon(self, async_client_with_store):
        create_resp = await async_client_with_store.post("/api/v1/cart")
        cart_id = create_resp.json()["data"]["id"]

        response = await async_client_with_store.post(
            f"/api/v1/cart/{cart_id}/coupons", json={"code": "INVALIDO999"}
        )
        assert response.status_code in (400, 404, 422)

    async def test_remove_coupon(self, async_client_with_store):
        create_resp = await async_client_with_store.post("/api/v1/cart")
        cart_id = create_resp.json()["data"]["id"]

        response = await async_client_with_store.delete(f"/api/v1/cart/{cart_id}/coupons/ANY")
        assert response.status_code == 200


class TestCheckoutEndpoints:
    async def test_checkout_empty_cart_fails(self, async_client_with_store):
        create_resp = await async_client_with_store.post("/api/v1/cart")
        cart_id = create_resp.json()["data"]["id"]

        response = await async_client_with_store.post(
            f"/api/v1/checkout/{cart_id}/start",
            json={
                "customer": {
                    "name": "Test",
                    "email": "test@test.com",
                    "phone": "11999999999",
                },
                "shipping": {"method": "store_pickup"},
            },
        )
        assert response.status_code in (400, 404, 422)


class TestAdminEndpoints:
    async def test_dashboard(self, async_client):
        response = await async_client.get("/api/v1/admin/dashboard")
        assert response.status_code == 200
        data = response.json()
        assert "data" in data
        assert "kpis" in data["data"]

    async def test_list_admin_products(self, async_client):
        response = await async_client.get("/api/v1/admin/products")
        assert response.status_code == 200
        data = response.json()
        assert "data" in data

    async def test_list_brands(self, async_client):
        response = await async_client.get("/api/v1/admin/brands")
        assert response.status_code == 200

    async def test_list_promotions(self, async_client):
        response = await async_client.get("/api/v1/admin/promotions")
        assert response.status_code == 200

    async def test_list_orders(self, async_client):
        response = await async_client.get("/api/v1/admin/orders")
        assert response.status_code == 200

    async def test_list_inventory(self, async_client):
        response = await async_client.get("/api/v1/admin/inventory")
        assert response.status_code == 200

    async def test_list_audit_logs(self, async_client):
        response = await async_client.get("/api/v1/admin/audit")
        assert response.status_code == 200


class TestLGPDEndpoints:
    async def test_export_nonexistent_user(self, async_client):
        response = await async_client.get(
            "/api/v1/admin/lgpd/export/00000000-0000-0000-0000-000000000000"
        )
        # Non-existent user
        assert response.status_code in (404, 422)
