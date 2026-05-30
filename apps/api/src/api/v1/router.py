from __future__ import annotations

from fastapi import APIRouter

from apps.api.src.api.v1 import auth
from apps.api.src.api.v1.admin.router import admin_router
from apps.api.src.api.v1.customer import cart, checkout, orders, profile, reviews
from apps.api.src.api.v1.public import catalog, search, shared_carts, storefront
from apps.api.src.api.v1.webhooks import payment as payment_webhooks
from apps.api.src.api.v1.webhooks import stripe as stripe_webhooks

api_router = APIRouter()

# Auth endpoints
api_router.include_router(auth.router, prefix="/auth", tags=["auth"])

# Public endpoints
api_router.include_router(catalog.router, prefix="/public", tags=["public"])
api_router.include_router(search.router, prefix="/public", tags=["search"])
api_router.include_router(storefront.router, prefix="/public", tags=["storefront"])
api_router.include_router(shared_carts.router, prefix="/public", tags=["shared-carts"])

# Customer endpoints
api_router.include_router(cart.router, prefix="/cart", tags=["cart"])
api_router.include_router(checkout.router, prefix="/checkout", tags=["checkout"])
api_router.include_router(orders.router, prefix="/customer/orders", tags=["customer-orders"])
api_router.include_router(reviews.router, prefix="/customer", tags=["customer-reviews"])
api_router.include_router(profile.router, prefix="/customer", tags=["customer-profile"])

# Admin endpoints
api_router.include_router(admin_router, prefix="/admin", tags=["admin"])

# Webhooks (external payment providers)
api_router.include_router(payment_webhooks.router, prefix="/webhooks", tags=["webhooks"])
api_router.include_router(stripe_webhooks.router, prefix="/webhooks", tags=["webhooks-stripe"])
