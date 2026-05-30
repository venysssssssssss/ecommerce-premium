from __future__ import annotations

from datetime import UTC, datetime
from typing import Any
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from apps.api.src.api.v1.dependencies.auth import require_public_store
from apps.api.src.core.database import get_db
from apps.api.src.core.exceptions import NotFoundError
from apps.api.src.domain.inventory.service import get_stock_for_variants
from apps.api.src.infrastructure.cache.catalog import catalog_cache
from apps.api.src.infrastructure.db.models import (
    Brand,
    Category,
    Product,
    ProductVariant,
    Promotion,
    Store,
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
    # Aliases for frontend compatibility
    is_featured: bool | None = Query(None, description="Alias for featured"),
    category: str | None = Query(None, description="Alias for category_slug"),
    # Search / sort / price filters
    q: str | None = Query(None, description="Full-text search query"),
    search: str | None = Query(None, description="Alias for q"),
    sort: str | None = Query(
        None,
        description="Sort: newest, price_asc, price_desc, name_asc, name_desc",
    ),
    min_price: float | None = Query(None, ge=0),
    max_price: float | None = Query(None, ge=0),
    store: Store = Depends(require_public_store),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    # Resolve aliases
    effective_featured = featured if featured is not None else is_featured
    effective_category_slug = category_slug or category
    effective_q = q or search

    store_slug = store.slug
    cache_filters = {
        "page": page,
        "per_page": per_page,
        "category_slug": effective_category_slug,
        "brand_slug": brand_slug,
        "status": status,
        "featured": effective_featured,
        "q": effective_q,
        "sort": sort,
        "min_price": min_price,
        "max_price": max_price,
    }

    # Try Redis cache
    cached = await catalog_cache.get(store_slug, cache_filters)
    if cached is not None:
        return cached  # type: ignore[no-any-return]

    # Build query — selectinload brand/category/variants/images for list
    query = (
        select(Product)
        .options(
            selectinload(Product.brand),
            selectinload(Product.category),
            selectinload(Product.images),  # needed for primary_image
            selectinload(Product.variants),
        )
        .where(Product.status == status)
        .where(Product.store_id == store.id)
    )

    if effective_category_slug:
        query = query.join(Category).where(Category.slug == effective_category_slug)
    if brand_slug:
        query = query.join(Product.brand).where(Brand.slug == brand_slug)
    if effective_featured is not None:
        query = query.where(Product.is_featured == effective_featured)
    if effective_q:
        search_term = f"%{effective_q}%"
        query = query.where(
            Product.name.ilike(search_term) | Product.short_description.ilike(search_term)
        )

    # Price filters (subquery on variants)
    if min_price is not None or max_price is not None:
        price_subq = (
            select(func.min(ProductVariant.price))
            .where(ProductVariant.product_id == Product.id, ProductVariant.is_active.is_(True))
            .correlate(Product)
            .scalar_subquery()
        )
        if min_price is not None:
            query = query.where(price_subq >= min_price)
        if max_price is not None:
            query = query.where(price_subq <= max_price)

    # Sorting
    sort_map = {
        "newest": Product.created_at.desc(),
        "price_asc": func.coalesce(
            select(func.min(ProductVariant.price))
            .where(ProductVariant.product_id == Product.id, ProductVariant.is_active.is_(True))
            .correlate(Product)
            .scalar_subquery(),
            999999,
        ).asc(),
        "price_desc": func.coalesce(
            select(func.min(ProductVariant.price))
            .where(ProductVariant.product_id == Product.id, ProductVariant.is_active.is_(True))
            .correlate(Product)
            .scalar_subquery(),
            0,
        ).desc(),
        "name_asc": Product.name.asc(),
        "name_desc": Product.name.desc(),
    }
    order_clause: Any = sort_map.get(sort or "", Product.created_at.desc())

    # Real COUNT
    count_query = (
        select(func.count(Product.id))
        .select_from(Product)
        .where(Product.status == status)
        .where(Product.store_id == store.id)
    )
    if effective_category_slug:
        count_query = count_query.join(Category).where(Category.slug == effective_category_slug)
    if brand_slug:
        count_query = count_query.join(Product.brand).where(Brand.slug == brand_slug)
    if effective_featured is not None:
        count_query = count_query.where(Product.is_featured == effective_featured)
    if effective_q:
        count_query = count_query.where(
            Product.name.ilike(search_term) | Product.short_description.ilike(search_term)
        )
    if min_price is not None or max_price is not None:
        count_price_subq = (
            select(func.min(ProductVariant.price))
            .where(ProductVariant.product_id == Product.id, ProductVariant.is_active.is_(True))
            .correlate(Product)
            .scalar_subquery()
        )
        if min_price is not None:
            count_query = count_query.where(count_price_subq >= min_price)
        if max_price is not None:
            count_query = count_query.where(count_price_subq <= max_price)
    total = (await db.execute(count_query)).scalar() or 0

    # Paginate
    offset = (page - 1) * per_page
    result = await db.execute(query.offset(offset).limit(per_page).order_by(order_clause))
    products = result.unique().scalars().all()

    # Batch-fetch min price and variant count
    product_ids = [p.id for p in products]
    price_data = {}
    if product_ids:
        price_result = await db.execute(
            select(
                ProductVariant.product_id,
                func.min(ProductVariant.price).label("min_price"),
                func.min(ProductVariant.promotional_price).label("min_promo"),
                func.count(ProductVariant.id).label("variant_count"),
            )
            .where(
                ProductVariant.product_id.in_(product_ids),
                ProductVariant.is_active.is_(True),
            )
            .group_by(ProductVariant.product_id)
        )
        price_data = {row.product_id: row for row in price_result.all()}

    # Real stock from InventoryLevel
    variant_ids = [v.id for p in products for v in p.variants if v.is_active]
    stock_map = await get_stock_for_variants(db, variant_ids)
    flash_pix_map = await _active_flash_pix_map(db, store, product_ids)

    response_data = {
        "data": [
            _product_to_list_item(p, price_data.get(p.id), stock_map, flash_pix_map.get(p.id))
            for p in products
        ],
        "meta": {
            "page": page,
            "per_page": per_page,
            "total": total,
            "total_pages": max(1, (total + per_page - 1) // per_page),
        },
    }

    await catalog_cache.set(store_slug, cache_filters, response_data, ttl=300)
    return response_data


@router.get("/products/{slug}")
async def get_product(
    slug: str,
    store: Store = Depends(require_public_store),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    result = await db.execute(
        select(Product)
        .options(
            selectinload(Product.variants),
            selectinload(Product.images),
            selectinload(Product.brand),
            selectinload(Product.category),
        )
        .where(Product.slug == slug)
        .where(Product.status == "published")
        .where(Product.store_id == store.id)
    )
    product = result.unique().scalar_one_or_none()

    if not product:
        raise NotFoundError("Product", slug)

    # Real stock for detail
    active_variant_ids = [v.id for v in product.variants if v.is_active]
    stock_map = await get_stock_for_variants(db, active_variant_ids)
    flash_pix_map = await _active_flash_pix_map(db, store, [product.id])

    return {"data": _product_to_dict(product, stock_map, flash_pix_map.get(product.id))}


# ============================================================
# Home
# ============================================================


@router.get("/home")
async def get_home(
    store: Store = Depends(require_public_store),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    """Dynamic home page data: featured products, categories, active promotions."""
    # Featured products (limit 8)
    featured_result = await db.execute(
        select(Product)
        .options(
            selectinload(Product.brand),
            selectinload(Product.category),
            selectinload(Product.images),
            selectinload(Product.variants),
        )
        .where(
            Product.status == "published",
            Product.is_featured.is_(True),
            Product.store_id == store.id,
        )
        .order_by(Product.created_at.desc())
        .limit(8)
    )
    featured = featured_result.unique().scalars().all()

    # Active categories
    cat_result = await db.execute(
        select(Category)
        .where(Category.is_active.is_(True), Category.store_id == store.id)
        .order_by(Category.sort_order)
        .limit(20)
    )
    categories = cat_result.scalars().all()

    # Active promotions
    now = datetime.now(UTC)
    promo_result = await db.execute(
        select(Promotion)
        .where(
            Promotion.is_active.is_(True),
            Promotion.ends_at > now,
            Promotion.store_id == store.id,
        )
        .order_by(Promotion.ends_at.asc())
        .limit(5)
    )
    promotions = promo_result.scalars().all()

    # Fetch stock for featured products
    variant_ids = [v.id for p in featured for v in p.variants if v.is_active]
    stock_map = await get_stock_for_variants(db, variant_ids)
    flash_pix_map = await _active_flash_pix_map(db, store, [p.id for p in featured])

    return {
        "data": {
            "featured_products": [
                _product_to_list_item(p, None, stock_map, flash_pix_map.get(p.id))
                for p in featured
            ],
            "categories": [
                {
                    "id": str(c.id),
                    "name": c.name,
                    "slug": c.slug,
                    "description": c.description,
                    "image_url": c.image_url,
                }
                for c in categories
            ],
            "promotions": [
                {
                    "id": str(p.id),
                    "name": p.name,
                    "description": p.description,
                    "type": p.type,
                    "discount_value": float(p.discount_value),
                    "coupon_code": p.coupon_code,
                    "ends_at": p.ends_at.isoformat() if p.ends_at else None,
                }
                for p in promotions
            ],
        }
    }


# ============================================================
# Categories
# ============================================================


@router.get("/categories")
async def list_categories(
    parent_id: UUID | None = Query(None),
    store: Store = Depends(require_public_store),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    query = select(Category).where(Category.is_active.is_(True), Category.store_id == store.id)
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
async def get_category(
    slug: str,
    store: Store = Depends(require_public_store),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    result = await db.execute(
        select(Category).where(
            Category.slug == slug,
            Category.is_active.is_(True),
            Category.store_id == store.id,
        )
    )
    category = result.scalar_one_or_none()

    if not category:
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


async def _active_flash_pix_map(
    db: AsyncSession, store: Store, product_ids: list[UUID]
) -> dict[UUID, Promotion]:
    if not product_ids:
        return {}
    now = datetime.now(UTC)
    result = await db.execute(
        select(Promotion)
        .where(
            Promotion.store_id == store.id,
            Promotion.type == "flash_pix",
            Promotion.is_active.is_(True),
            Promotion.starts_at <= now,
            Promotion.ends_at > now,
        )
        .order_by(Promotion.priority.desc(), Promotion.ends_at.asc())
    )
    wanted = {str(product_id) for product_id in product_ids}
    campaigns: dict[UUID, Promotion] = {}
    for promo in result.scalars().all():
        eligible = {value.strip() for value in promo.eligible_product_ids.split(",") if value.strip()}
        for product_id in wanted & eligible:
            product_uuid = UUID(product_id)
            campaigns.setdefault(product_uuid, promo)
    return campaigns


def _flash_pix_payload(promo: Promotion, base_price: float) -> dict[str, Any]:
    discount_percent = float(promo.discount_value)
    discounted_price = max(0.0, round(base_price * (1 - discount_percent / 100), 2))
    return {
        "id": str(promo.id),
        "name": promo.name,
        "discount_percent": discount_percent,
        "discounted_price": discounted_price,
        "coupon_code": promo.coupon_code,
        "ends_at": promo.ends_at.isoformat(),
    }


def _product_to_list_item(
    product: Product,
    price_row: Any = None,
    stock_map: dict[UUID, int] | None = None,
    flash_pix: Promotion | None = None,
) -> dict[str, Any]:
    """Lean DTO for product list — no full variants/images."""
    stock_map = stock_map or {}
    min_price = float(getattr(price_row, "min_price", 0) or 0)
    min_promo = getattr(price_row, "min_promo", None)
    variant_count = getattr(price_row, "variant_count", 0) or 0
    total_stock = sum(stock_map.get(v.id, 0) for v in (product.variants or []) if v.is_active)
    primary_image = next(
        (
            img.url
            for img in sorted(product.images or [], key=lambda x: x.sort_order)
            if img.is_primary
        ),
        None,
    )

    return {
        "id": str(product.id),
        "name": product.name,
        "slug": product.slug,
        "short_description": product.short_description,
        "status": product.status,
        "is_featured": product.is_featured,
        "tags": product.tags.split(",") if product.tags else [],
        "brand": {
            "id": str(product.brand.id),
            "name": product.brand.name,
            "slug": product.brand.slug,
        }
        if product.brand
        else None,
        "category": {
            "id": str(product.category.id),
            "name": product.category.name,
            "slug": product.category.slug,
        }
        if product.category
        else None,
        "min_price": min_price,
        "min_promotional_price": float(min_promo) if min_promo else None,
        "total_stock": total_stock,
        "variant_count": variant_count,
        "primary_image": primary_image,
        "flash_pix": _flash_pix_payload(flash_pix, min_price) if flash_pix else None,
        "created_at": product.created_at.isoformat(),
    }


def _product_to_dict(
    product: Product,
    stock_map: dict[UUID, int] | None = None,
    flash_pix: Promotion | None = None,
) -> dict[str, Any]:
    """Full DTO for product detail page."""
    stock_map = stock_map or {}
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
        }
        if product.brand
        else None,
        "category": {
            "id": str(product.category.id),
            "name": product.category.name,
            "slug": product.category.slug,
        }
        if product.category
        else None,
        "min_price": min(prices) if prices else 0,
        "min_promotional_price": min(promos) if promos else None,
        "flash_pix": _flash_pix_payload(flash_pix, min(prices) if prices else 0)
        if flash_pix
        else None,
        "total_stock": sum(stock_map.get(v.id, 0) for v in active_variants),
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
