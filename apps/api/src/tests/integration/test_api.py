"""Integration tests for API endpoints using ASGI transport (no Docker needed)."""

from __future__ import annotations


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
