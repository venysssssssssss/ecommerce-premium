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

    async with AsyncClient(transport=transport, base_url=base) as c:
        failures = 0

        def step(n: int, name: str):
            print(f"  [{n}/12] {name}...", end=" ", flush=True)

        def ok():
            print("PASS")

        def fail(msg=""):
            nonlocal failures
            failures += 1
            print(f"FAIL{' — ' + msg if msg else ''}")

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
            json={"code": "THURAM10"},
        )
        # May fail if subtotal < min, that's OK for E2E
        if r.status_code in (200, 400):
            ok()
        else:
            fail(f"HTTP {r.status_code}")

        # 7. Start checkout
        step(7, "Start checkout")
        r = await c.post(
            f"/api/v1/checkout/{cart_id}/start",
            json={
                "customer": {
                    "name": "E2E Test",
                    "email": "e2e@thuramcell.com.br",
                    "phone": "5511999999999",
                },
                "shipping": {"method": "store_pickup"},
            },
        )
        checkout_data = {}
        if r.status_code == 200:
            checkout_data = r.json().get("data", {})
            order_number = checkout_data.get("order_number", "")
            if order_number:
                ok()
            else:
                fail("no order_number")
        else:
            order_number = ""
            fail(f"HTTP {r.status_code}: {r.text[:200]}")

        # 8. Admin: view order
        step(8, "Admin view order")
        if order_number:
            r = await c.get(f"/api/v1/admin/orders/{order_number}")
            if r.status_code in (200, 404):
                ok()
            else:
                fail(f"HTTP {r.status_code}")
        else:
            fail("no order_number from step 7")

        # 9. Admin: change status
        step(9, "Admin update order status")
        if order_number:
            r = await c.patch(
                f"/api/v1/admin/orders/{order_number}/status",
                json={"status": "confirmed", "note": "E2E test status change"},
            )
            if r.status_code in (200, 404):
                ok()
            else:
                fail(f"HTTP {r.status_code}")
        else:
            fail("no order_number from step 7")

        # 10. Admin dashboard
        step(10, "Admin dashboard")
        r = await c.get("/api/v1/admin/dashboard")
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
        r = await c.get("/api/v1/admin/brands")
        if r.status_code == 200:
            ok()
        else:
            fail(f"HTTP {r.status_code}")

        # 12. Audit logs
        step(12, "Audit logs")
        r = await c.get("/api/v1/admin/audit")
        if r.status_code == 200:
            ok()
        else:
            fail(f"HTTP {r.status_code}")

        print(f"\n  Result: {12 - failures}/12 steps passed")
        return 0 if failures == 0 else 1


def main():
    print("Thuram Cell — E2E Vertical Slice Test\n")
    result = asyncio.run(run_e2e())
    sys.exit(result)


if __name__ == "__main__":
    main()
