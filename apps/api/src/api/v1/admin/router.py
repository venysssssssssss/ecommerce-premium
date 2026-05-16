from __future__ import annotations

from fastapi import APIRouter

from apps.api.src.api.v1.admin import (
    audit,
    brands,
    bulk,
    categories,
    coupons,
    customers,
    dashboard,
    inventory,
    lgpd,
    media,
    orders,
    products,
    promotions,
    reviews,
    settings,
    stores,
    usage,
    users,
)

admin_router = APIRouter()

admin_router.include_router(dashboard.router, prefix="", tags=["admin-dashboard"])
admin_router.include_router(products.router, prefix="/products", tags=["admin-products"])
admin_router.include_router(categories.router, prefix="/categories", tags=["admin-categories"])
admin_router.include_router(brands.router, prefix="/brands", tags=["admin-brands"])
admin_router.include_router(orders.router, prefix="", tags=["admin-orders"])
admin_router.include_router(promotions.router, prefix="/promotions", tags=["admin-promotions"])
admin_router.include_router(inventory.router, prefix="/inventory", tags=["admin-inventory"])
admin_router.include_router(media.router, prefix="/media", tags=["admin-media"])
admin_router.include_router(audit.router, prefix="/audit", tags=["admin-audit"])
admin_router.include_router(lgpd.router, prefix="/lgpd", tags=["admin-lgpd"])
admin_router.include_router(users.router, prefix="/users", tags=["admin-users"])
admin_router.include_router(settings.router, prefix="/settings", tags=["admin-settings"])
admin_router.include_router(reviews.router, prefix="/reviews", tags=["admin-reviews"])
admin_router.include_router(stores.router, prefix="", tags=["admin-stores"])
admin_router.include_router(usage.router, prefix="", tags=["admin-usage"])
admin_router.include_router(coupons.router, prefix="/coupons", tags=["admin-coupons"])
admin_router.include_router(bulk.router, prefix="/products", tags=["admin-bulk"])
admin_router.include_router(customers.router, prefix="", tags=["admin-customers"])
