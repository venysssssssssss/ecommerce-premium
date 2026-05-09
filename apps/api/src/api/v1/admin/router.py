from __future__ import annotations

from fastapi import APIRouter

from apps.api.src.api.v1.admin import categories, dashboard, inventory, orders, products, promotions

admin_router = APIRouter()

admin_router.include_router(dashboard.router, prefix="", tags=["admin-dashboard"])
admin_router.include_router(products.router, prefix="/products", tags=["admin-products"])
admin_router.include_router(categories.router, prefix="/categories", tags=["admin-categories"])
admin_router.include_router(orders.router, prefix="", tags=["admin-orders"])
admin_router.include_router(promotions.router, prefix="/promotions", tags=["admin-promotions"])
admin_router.include_router(inventory.router, prefix="/inventory", tags=["admin-inventory"])
