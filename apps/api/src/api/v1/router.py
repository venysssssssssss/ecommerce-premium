from __future__ import annotations

from fastapi import APIRouter

from apps.api.src.api.v1.admin.router import admin_router
from apps.api.src.api.v1.customer import cart, checkout, orders
from apps.api.src.api.v1.public import catalog, search
from apps.api.src.api.v1.webhooks import payment as payment_webhooks

api_router = APIRouter()

# Public endpoints
api_router.include_router(catalog.router, prefix="/public", tags=["public"])
api_router.include_router(search.router, prefix="/public", tags=["search"])

# Customer endpoints
api_router.include_router(cart.router, prefix="/cart", tags=["cart"])
api_router.include_router(checkout.router, prefix="/checkout", tags=["checkout"])
api_router.include_router(orders.router, prefix="/customer/orders", tags=["customer-orders"])

# Admin endpoints
api_router.include_router(admin_router, prefix="/admin", tags=["admin"])

# Webhooks (external payment providers)
api_router.include_router(payment_webhooks.router, prefix="/webhooks", tags=["webhooks"])
