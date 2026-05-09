from __future__ import annotations

from fastapi import APIRouter

from apps.api.src.api.v1.admin import orders, products

admin_router = APIRouter()

admin_router.include_router(products.router, prefix="/products", tags=["admin-products"])
admin_router.include_router(orders.router, prefix="", tags=["admin-orders"])
