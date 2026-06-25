#!/usr/bin/env python3
"""End-to-end test: full vertical slice transaction via ASGI transport."""

from __future__ import annotations

import asyncio
import sys

from httpx import ASGITransport, AsyncClient


async def run_e2e() -> int:
    """Run the 12-step E2E test. Returns 0 on success, 1 on failure."""
    from apps.api.src.main import app

    transport = ASGITransport(app=app)
    base = "http://test"

    headers = {"X-Store-Slug": "fast-shopping", "X-Requested-With": "XMLHttpRequest"}

    async with AsyncClient(transport=transport, base_url=base, headers=headers) as c:
        failures = 0
        admin_headers = dict(headers)

        def step(n: int, name: str):
            print(f"  [{n}/12] {name}...", end=" ", flush=True)

        def ok():
            print("PASS")

        def fail(msg=""):
            nonlocal failures
            failures += 1
            print(f"FAIL{' — ' + msg if msg else ''}")

        # 0. Admin login for protected admin steps
        login_response = await c.post(
            "/api/v1/auth/login",
            json={"email": "admin@fastshopping.com.br", "password": "Admin@2026!"},
        )
        if login_response.status_code == 200:
            token = login_response.json().get("access_token", "")
            admin_headers["Authorization"] = f"Bearer {token}"
        else:
            failures += 1
            print(f"  [0/12] Admin login... FAIL — HTTP {login_response.status_code}")

        cart_id = ""
        variant_id = None
        order_number = ""

        # 1. List products
        step(1, "List products")
        r = await c.get("/api/v1/public/products")
        if r.status_code == 200:
            data = r.json()
            if "data" in data:
                ok()
            else:
                fail("missing 'data' key")
        else:
            fail(f"HTTP {r.status_code}")

        # 2. Create cart
        step(2, "Create cart")
        r = await c.post("/api/v1/cart")
        if r.status_code == 200:
            cart = r.json().get("data", {})
            cart_id = cart.get("id", "")
            if cart_id:
                ok()
            else:
                fail("no cart id")
        else:
            cart_id = ""
            fail(f"HTTP {r.status_code}")

        # 3. Get products for a variant ID
        step(3, "Get first product variant")
        r = await c.get("/api/v1/public/products", params={"per_page": 1})
        products = r.json().get("data", [])
        if products:
            product = products[0]
            # Get full product to find variants
            slug = product.get("slug", "")
            r2 = await c.get(f"/api/v1/public/products/{slug}")
            detail = r2.json().get("data", {})
            variants = detail.get("variants", [])
            if variants:
                variant_id = variants[0]["id"]
                ok()
            else:
                fail("product has no variants")
        else:
            variant_id = None
            fail("no products in catalog")

        # 4. Add item to cart
        step(4, "Add item to cart")
        if variant_id:
            r = await c.post(
                f"/api/v1/cart/{cart_id}/items",
                json={"variant_id": variant_id, "quantity": 2},
            )
            if r.status_code == 200:
                ok()
            else:
                fail(f"HTTP {r.status_code}")
        else:
            fail("no variant_id from step 3")

        # 5. View cart
        step(5, "View cart")
        r = await c.get(f"/api/v1/cart/{cart_id}")
        if r.status_code == 200:
            cart_data = r.json().get("data", {})
            if cart_data.get("item_count", 0) > 0:
                ok()
            else:
                fail("cart is empty after adding item")
        else:
            fail(f"HTTP {r.status_code}")

        # 6. Apply coupon
        step(6, "Apply coupon")
        r = await c.post(
            f"/api/v1/cart/{cart_id}/coupons",
            json={"code": "FAST10"},
        )
        # May fail if subtotal < min, that's OK for E2E
        if r.status_code in (200, 400):
            ok()
        else:
            fail(f"HTTP {r.status_code}")

        # 7. Start and complete checkout
        step(7, "Start and complete checkout")
        r = await c.post(
            f"/api/v1/checkout/{cart_id}/start",
            json={
                "customer": {
                    "name": "E2E Test",
                    "email": "e2e@fastshopping.com.br",
                    "phone": "5511999999999",
                },
                "shipping": {"method": "store_pickup"},
            },
        )
        if r.status_code == 200 and r.json().get("data", {}).get("session_id"):
            complete = await c.post(
                f"/api/v1/checkout/{cart_id}/complete",
                json={"method": "pix"},
                headers={**headers, "Idempotency-Key": f"e2e-{cart_id}"},
            )
            if complete.status_code == 200:
                checkout_data = complete.json().get("data", {})
                order_number = checkout_data.get("order_number", "")
                order_id = checkout_data.get("order_id", "")
                if order_number and order_id:
                    ok()
                else:
                    fail("missing order_number or order_id")
            else:
                order_id = ""
                order_number = ""
                fail(f"complete HTTP {complete.status_code}: {complete.text[:200]}")
        else:
            order_id = ""
            order_number = ""
            fail(f"start HTTP {r.status_code}: {r.text[:200]}")

        # 8. Admin: view order
        step(8, "Admin view order")
        if order_id:
            r = await c.get(f"/api/v1/admin/orders/{order_id}", headers=admin_headers)
            if r.status_code == 200:
                ok()
            else:
                fail(f"HTTP {r.status_code}")
        else:
            fail("no order_id from step 7")

        # 9. Admin: change status
        step(9, "Admin update order status")
        if order_id:
            r = await c.patch(
                f"/api/v1/admin/orders/{order_id}/status",
                json={"status": "confirmed", "note": "E2E test status change"},
                headers=admin_headers,
            )
            if r.status_code == 200:
                ok()
            else:
                fail(f"HTTP {r.status_code}")
        else:
            fail("no order_id from step 7")

        # 10. Admin dashboard
        step(10, "Admin dashboard")
        r = await c.get("/api/v1/admin/dashboard", headers=admin_headers)
        if r.status_code == 200:
            data = r.json().get("data", {})
            if "kpis" in data:
                ok()
            else:
                fail("missing kpis")
        else:
            fail(f"HTTP {r.status_code}")

        # 11. List brands
        step(11, "List brands")
        r = await c.get("/api/v1/admin/brands", headers=admin_headers)
        if r.status_code == 200:
            ok()
        else:
            fail(f"HTTP {r.status_code}")

        # 12. Audit logs
        step(12, "Audit logs")
        r = await c.get("/api/v1/admin/audit", headers=admin_headers)
        if r.status_code == 200:
            ok()
        else:
            fail(f"HTTP {r.status_code}")

        print(f"\n  Result: {12 - failures}/12 steps passed")
        return 0 if failures == 0 else 1


def main():
    print("FAST SHOPPING — E2E Vertical Slice Test\n")
    result = asyncio.run(run_e2e())
    sys.exit(result)


if __name__ == "__main__":
    main()
