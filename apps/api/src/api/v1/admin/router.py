from __future__ import annotations

from fastapi import APIRouter

from apps.api.src.api.v1.admin import (
    assisted_sales,
    audit,
    billing,
    brands,
    bulk,
    campaigns,
    carts,
    categories,
    coupons,
    custom_design,
    customers,
    dashboard,
    feature_flags,
    growth,
    integrations,
    inventory,
    lgpd,
    media,
    message_templates,
    notifications_admin,
    orders,
    products,
    profile,
    promotions,
    reviews,
    roles,
    settings,
    stores,
    tenant,
    usage,
    users,
)

admin_router = APIRouter()

admin_router.include_router(dashboard.router, prefix="", tags=["admin-dashboard"])
admin_router.include_router(growth.router, prefix="", tags=["admin-growth"])
admin_router.include_router(assisted_sales.router, prefix="", tags=["admin-assisted-sales"])
admin_router.include_router(products.router, prefix="/products", tags=["admin-products"])
admin_router.include_router(categories.router, prefix="/categories", tags=["admin-categories"])
admin_router.include_router(brands.router, prefix="/brands", tags=["admin-brands"])
admin_router.include_router(orders.router, prefix="", tags=["admin-orders"])
admin_router.include_router(profile.router, prefix="", tags=["admin-profile"])
admin_router.include_router(promotions.router, prefix="/promotions", tags=["admin-promotions"])
admin_router.include_router(inventory.router, prefix="/inventory", tags=["admin-inventory"])
admin_router.include_router(media.router, prefix="/media", tags=["admin-media"])
admin_router.include_router(audit.router, prefix="/audit", tags=["admin-audit"])
admin_router.include_router(lgpd.router, prefix="/lgpd", tags=["admin-lgpd"])
admin_router.include_router(users.router, prefix="/users", tags=["admin-users"])
admin_router.include_router(settings.router, prefix="/settings", tags=["admin-settings"])
admin_router.include_router(reviews.router, prefix="/reviews", tags=["admin-reviews"])
admin_router.include_router(stores.router, prefix="", tags=["admin-stores"])
admin_router.include_router(tenant.router, prefix="", tags=["admin-tenant"])
admin_router.include_router(usage.router, prefix="", tags=["admin-usage"])
admin_router.include_router(coupons.router, prefix="/coupons", tags=["admin-coupons"])
admin_router.include_router(campaigns.router, prefix="", tags=["admin-campaigns"])
admin_router.include_router(carts.router, prefix="", tags=["admin-carts"])
admin_router.include_router(bulk.router, prefix="/products", tags=["admin-bulk"])
admin_router.include_router(customers.router, prefix="", tags=["admin-customers"])
admin_router.include_router(billing.router, prefix="", tags=["admin-billing"])
admin_router.include_router(integrations.router, prefix="", tags=["admin-integrations"])
admin_router.include_router(message_templates.router, prefix="", tags=["admin-message-templates"])
admin_router.include_router(notifications_admin.router, prefix="", tags=["admin-notifications"])
admin_router.include_router(roles.router, prefix="", tags=["admin-roles"])
admin_router.include_router(custom_design.router, prefix="", tags=["admin-custom-design"])
admin_router.include_router(feature_flags.router, prefix="", tags=["admin-feature-flags"])
