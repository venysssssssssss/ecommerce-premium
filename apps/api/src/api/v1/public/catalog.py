from __future__ import annotations

from typing import Any
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import joinedload

from apps.api.src.core.database import get_db
from apps.api.src.infrastructure.db.models import (
    Category,
    Product,
    ProductImage,
    ProductVariant,
)

router = APIRouter()


# ============================================================
# Products
# ============================================================


@router.get("/products")
async def list_products(
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
    category_slug: str | None = Query(None),
    brand_slug: str | None = Query(None),
    status: str = Query("published"),
    featured: bool | None = Query(None),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    query = (
        select(Product)
        .options(
            joinedload(Product.variants),
            joinedload(Product.images),
            joinedload(Product.brand),
            joinedload(Product.category),
        )
        .where(Product.status == status)
    )

    if category_slug:
        query = query.join(Category).where(Category.slug == category_slug)
    if brand_slug:
        from apps.api.src.infrastructure.db.models import Brand
        query = query.join(Brand).where(Brand.slug == brand_slug)
    if featured is not None:
        query = query.where(Product.is_featured == featured)

    # Count
    count_query = select(Product).where(Product.status == status)
    if category_slug:
        count_query = count_query.join(Category).where(Category.slug == category_slug)
    total_result = await db.execute(count_query)
    total = len(total_result.scalars().all())

    # Paginate
    offset = (page - 1) * per_page
    result = await db.execute(query.offset(offset).limit(per_page).order_by(Product.created_at.desc()))
    products = result.unique().scalars().all()

    return {
        "data": [_product_to_dict(p) for p in products],
        "meta": {
            "page": page,
            "per_page": per_page,
            "total": total,
            "total_pages": max(1, (total + per_page - 1) // per_page),
        },
    }


@router.get("/products/{slug}")
async def get_product(slug: str, db: AsyncSession = Depends(get_db)) -> dict[str, Any]:
    result = await db.execute(
        select(Product)
        .options(
            joinedload(Product.variants),
            joinedload(Product.images),
            joinedload(Product.brand),
            joinedload(Product.category),
        )
        .where(Product.slug == slug)
        .where(Product.status == "published")
    )
    product = result.unique().scalar_one_or_none()

    if not product:
        from apps.api.src.core.exceptions import NotFoundError
        raise NotFoundError("Product", slug)

    return {"data": _product_to_dict(product)}


# ============================================================
# Categories
# ============================================================


@router.get("/categories")
async def list_categories(
    parent_id: UUID | None = Query(None),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    query = select(Category).where(Category.is_active == True)
    if parent_id is not None:
        query = query.where(Category.parent_id == parent_id)
    query = query.order_by(Category.sort_order)

    result = await db.execute(query)
    categories = result.scalars().all()

    return {
        "data": [
            {
                "id": str(c.id),
                "name": c.name,
                "slug": c.slug,
                "description": c.description,
                "image_url": c.image_url,
                "parent_id": str(c.parent_id) if c.parent_id else None,
                "sort_order": c.sort_order,
                "seo_title": c.seo_title,
                "seo_description": c.seo_description,
            }
            for c in categories
        ]
    }


@router.get("/categories/{slug}")
async def get_category(slug: str, db: AsyncSession = Depends(get_db)) -> dict[str, Any]:
    result = await db.execute(
        select(Category).where(Category.slug == slug).where(Category.is_active == True)
    )
    category = result.scalar_one_or_none()

    if not category:
        from apps.api.src.core.exceptions import NotFoundError
        raise NotFoundError("Category", slug)

    return {
        "data": {
            "id": str(category.id),
            "name": category.name,
            "slug": category.slug,
            "description": category.description,
            "image_url": category.image_url,
            "parent_id": str(category.parent_id) if category.parent_id else None,
            "seo_title": category.seo_title,
            "seo_description": category.seo_description,
        }
    }


# ============================================================
# Helpers
# ============================================================


def _product_to_dict(product: Product) -> dict[str, Any]:
    active_variants = [v for v in product.variants if v.is_active]
    prices = [float(v.price) for v in active_variants]
    promos = [float(v.promotional_price) for v in active_variants if v.promotional_price]

    return {
        "id": str(product.id),
        "name": product.name,
        "slug": product.slug,
        "short_description": product.short_description,
        "description": product.description,
        "status": product.status,
        "is_featured": product.is_featured,
        "tags": product.tags.split(",") if product.tags else [],
        "seo_title": product.seo_title,
        "seo_description": product.seo_description,
        "og_image_url": product.og_image_url,
        "warranty": product.warranty,
        "accessories_included": product.accessories_included,
        "invoice_available": product.invoice_available,
        "battery_health": product.battery_health,
        "model_compatible": product.model_compatible,
        "material": product.material,
        "protection_type": product.protection_type,
        "reinforced_edge": product.reinforced_edge,
        "brand": {
            "id": str(product.brand.id),
            "name": product.brand.name,
            "slug": product.brand.slug,
        } if product.brand else None,
        "category": {
            "id": str(product.category.id),
            "name": product.category.name,
            "slug": product.category.slug,
        } if product.category else None,
        "min_price": min(prices) if prices else 0,
        "min_promotional_price": min(promos) if promos else None,
        "total_stock": len(active_variants) * 10,  # Estimated from active variants
        "variants": [
            {
                "id": str(v.id),
                "sku": v.sku,
                "name": v.name,
                "color": v.color,
                "storage": v.storage,
                "ram": v.ram,
                "condition": v.condition,
                "price": float(v.price),
                "promotional_price": float(v.promotional_price) if v.promotional_price else None,
                "weight_grams": v.weight_grams,
                "is_active": v.is_active,
            }
            for v in active_variants
        ],
        "images": [
            {
                "id": str(img.id),
                "url": img.url,
                "alt_text": img.alt_text,
                "sort_order": img.sort_order,
                "is_primary": img.is_primary,
            }
            for img in sorted(product.images, key=lambda x: x.sort_order)
        ],
        "created_at": product.created_at.isoformat(),
        "updated_at": product.updated_at.isoformat(),
    }
