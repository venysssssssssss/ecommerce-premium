from __future__ import annotations

from datetime import UTC, datetime
from typing import Any
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, Header, HTTPException
from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from apps.api.src.api.v1.dependencies.auth import require_auth, require_permission, require_store
from apps.api.src.core.database import get_db
from apps.api.src.core.error_messages import error_response
from apps.api.src.core.idempotency import check_idempotency, store_idempotency
from apps.api.src.domain.commerce_events import emit_commerce_event
from apps.api.src.domain.inventory.service import get_stock_for_variants
from apps.api.src.infrastructure.cache.admin_cache import admin_cache
from apps.api.src.infrastructure.cache.catalog import catalog_cache
from apps.api.src.infrastructure.db.models import (
    AuditLog,
    Brand,
    Category,
    InventoryLevel,
    Order,
    Product,
    ProductImage,
    ProductVariant,
    StockLocation,
    Store,
    User,
)
from apps.api.src.infrastructure.search import index_product, remove_product

router = APIRouter(dependencies=[Depends(require_auth)])


def _parse_uuid(val: str, name: str = "id") -> UUID:
    """Parse a UUID string, raising 422 on invalid format."""
    try:
        return UUID(val)
    except ValueError:
        raise HTTPException(
            status_code=422,
            detail=f"Invalid UUID format for {name}: {val}",
        ) from None


async def _require_store_ref(
    db: AsyncSession,
    model: type[Brand] | type[Category],
    value: str | None,
    store: Store,
    name: str,
) -> UUID | None:
    if not value:
        return None
    ref_id = _parse_uuid(value, name)
    exists = (
        await db.execute(select(model.id).where(model.id == ref_id, model.store_id == store.id))
    ).scalar_one_or_none()
    if exists is None:
        raise error_response(f"not_found.{name.removesuffix('_id')}", 404)
    return ref_id


async def _get_or_create_default_stock_location(
    db: AsyncSession,
    store: Store,
) -> StockLocation:
    result = await db.execute(
        select(StockLocation)
        .where(StockLocation.store_id == store.id, StockLocation.is_active.is_(True))
        .order_by(StockLocation.name)
        .limit(1)
    )
    location = result.scalar_one_or_none()
    if location:
        return location

    location = StockLocation(
        id=uuid4(),
        store_id=store.id,
        name="Loja Principal",
        code=f"MAIN-{str(store.id)[:8]}",
    )
    db.add(location)
    return location


class VariantCreate(BaseModel):
    sku: str
    name: str = ""
    color: str = ""
    storage: str = ""
    ram: str = ""
    condition: str = "new"
    price: float = 0
    promotional_price: float | None = None
    cost_price: float | None = None
    weight_grams: int = 0
    stock_quantity: int = 0


class ProductCreate(BaseModel):
    name: str
    slug: str = ""
    short_description: str = ""
    description: str = ""
    brand_id: str | None = None
    category_id: str | None = None
    status: str = "draft"
    is_featured: bool = False
    tags: str = ""
    seo_title: str = ""
    seo_description: str = ""
    warranty: str = ""
    model_compatible: str = ""
    material: str = ""
    protection_type: str = ""
    reinforced_edge: bool = False
    accessories_included: str = ""
    variants: list[VariantCreate] = []


class ProductImageUpdate(BaseModel):
    id: str | None = None  # existing image id to update, omit for new
    url: str = ""
    alt_text: str = ""
    sort_order: int = 0
    is_primary: bool = False


class ProductUpdate(BaseModel):
    name: str | None = None
    short_description: str | None = None
    description: str | None = None
    status: str | None = None
    is_featured: bool | None = None
    tags: str | None = None
    seo_title: str | None = None
    seo_description: str | None = None
    warranty: str | None = None
    model_compatible: str | None = None
    category_id: str | None = None
    brand_id: str | None = None
    images: list[ProductImageUpdate] | None = None
    variants: list[VariantUpdate] | None = None


@router.get("", dependencies=[Depends(require_permission("manage_products"))])
async def list_products(
    page: int = 1,
    per_page: int = 20,
    status: str | None = None,
    search: str | None = None,
    category_id: str | None = None,
    brand_id: str | None = None,
    min_price: float | None = None,
    max_price: float | None = None,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    query = (
        select(Product)
        .options(
            selectinload(Product.variants),
            selectinload(Product.images),
            selectinload(Product.brand),
            selectinload(Product.category),
        )
        .where(Product.store_id == store.id)
        .order_by(Product.created_at.desc())
    )

    if status:
        query = query.where(Product.status == status)
    if search:
        query = query.where(Product.name.ilike(f"%{search}%") | Product.slug.ilike(f"%{search}%"))
    if category_id:
        query = query.where(Product.category_id == _parse_uuid(category_id, "category_id"))
    if brand_id:
        query = query.where(Product.brand_id == _parse_uuid(brand_id, "brand_id"))
    if min_price is not None or max_price is not None:
        price_subq = select(ProductVariant.product_id).where(ProductVariant.is_active.is_(True))
        if min_price is not None:
            price_subq = price_subq.where(ProductVariant.price >= min_price)
        if max_price is not None:
            price_subq = price_subq.where(ProductVariant.price <= max_price)
        query = query.where(Product.id.in_(price_subq))

    # Count
    count_query = (
        select(func.count(Product.id)).select_from(Product).where(Product.store_id == store.id)
    )
    if status:
        count_query = count_query.where(Product.status == status)
    if search:
        count_query = count_query.where(
            Product.name.ilike(f"%{search}%") | Product.slug.ilike(f"%{search}%")
        )
    if category_id:
        count_query = count_query.where(
            Product.category_id == _parse_uuid(category_id, "category_id")
        )
    if brand_id:
        count_query = count_query.where(Product.brand_id == _parse_uuid(brand_id, "brand_id"))
    if min_price is not None or max_price is not None:
        price_subq2 = select(ProductVariant.product_id).where(ProductVariant.is_active.is_(True))
        if min_price is not None:
            price_subq2 = price_subq2.where(ProductVariant.price >= min_price)
        if max_price is not None:
            price_subq2 = price_subq2.where(ProductVariant.price <= max_price)
        count_query = count_query.where(Product.id.in_(price_subq2))
    total = (await db.execute(count_query)).scalar() or 0

    offset = (page - 1) * per_page
    result = await db.execute(query.offset(offset).limit(per_page))
    products = result.unique().scalars().all()

    # Real stock aggregate from InventoryLevel
    variant_ids = [v.id for p in products for v in p.variants if v.is_active]
    stock_map = await get_stock_for_variants(db, variant_ids) if variant_ids else {}

    return {
        "data": [
            {
                "id": str(p.id),
                "name": p.name,
                "slug": p.slug,
                "status": p.status,
                "is_featured": p.is_featured,
                "category": {
                    "id": str(p.category.id),
                    "name": p.category.name,
                }
                if p.category
                else None,
                "brand": {
                    "id": str(p.brand.id),
                    "name": p.brand.name,
                }
                if p.brand
                else None,
                "min_price": float(min((v.price for v in p.variants if v.is_active), default=0)),
                "total_stock": sum(stock_map.get(v.id, 0) for v in p.variants if v.is_active),
                "variant_count": len(p.variants),
                "primary_image": next(
                    (
                        img.url
                        for img in sorted(p.images, key=lambda x: x.sort_order)
                        if img.is_primary
                    ),
                    None,
                ),
                "created_at": p.created_at.isoformat(),
            }
            for p in products
        ],
        "meta": {
            "page": page,
            "per_page": per_page,
            "total": total,
            "total_pages": max(1, (total + per_page - 1) // per_page),
        },
    }


@router.post("", dependencies=[Depends(require_permission("manage_products"))])
async def create_product(
    body: ProductCreate,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
    current_user: User = Depends(require_auth),
    idempotency_key: str | None = Header(None, alias="Idempotency-Key"),
) -> dict[str, Any]:
    from apps.api.src.domain.entitlements import check_product_limit

    # Idempotency check — short-circuit if already processed
    if idempotency_key:
        cached = await check_idempotency(db, idempotency_key)
        if cached is not None:
            return cached

    await check_product_limit(db, store)
    slug = body.slug or body.name.lower().replace(" ", "-")
    product_id = uuid4()

    # Check slug uniqueness within store
    existing_slug = (
        await db.execute(select(Product).where(Product.slug == slug, Product.store_id == store.id))
    ).scalar_one_or_none()
    if existing_slug:
        raise error_response("conflict.slug_exists", 409)

    product = Product(
        id=product_id,
        store_id=store.id,
        name=body.name,
        slug=slug,
        short_description=body.short_description,
        description=body.description,
        brand_id=await _require_store_ref(db, Brand, body.brand_id, store, "brand_id"),
        category_id=await _require_store_ref(db, Category, body.category_id, store, "category_id"),
        status=body.status,
        is_featured=body.is_featured,
        tags=body.tags,
        seo_title=body.seo_title,
        seo_description=body.seo_description,
        warranty=body.warranty,
        model_compatible=body.model_compatible,
        material=body.material,
        protection_type=body.protection_type,
        reinforced_edge=body.reinforced_edge,
        accessories_included=body.accessories_included,
    )
    db.add(product)

    # Resolve a store-scoped stock location once (create default if none exists).
    location = await _get_or_create_default_stock_location(db, store)

    for v_data in body.variants:
        variant = ProductVariant(
            id=uuid4(),
            product_id=product_id,
            store_id=store.id,
            sku=v_data.sku,
            name=v_data.name,
            color=v_data.color,
            storage=v_data.storage,
            ram=v_data.ram,
            condition=v_data.condition,
            price=v_data.price,
            promotional_price=v_data.promotional_price,
            cost_price=v_data.cost_price,
            weight_grams=v_data.weight_grams,
            is_active=True,
        )
        db.add(variant)

        inventory = InventoryLevel(
            id=uuid4(),
            variant_id=variant.id,
            location_id=location.id,
            quantity=v_data.stock_quantity,
            reserved_quantity=0,
        )
        db.add(inventory)

    await emit_commerce_event(
        db,
        event="product.created",
        store_id=store.id,
        tenant_id=store.tenant_id,
        aggregate_type="product",
        aggregate_id=product_id,
        payload={"slug": slug, "status": product.status},
    )

    # Audit log
    import json

    db.add(
        AuditLog(
            store_id=store.id,
            user_id=current_user.id,
            action="product.created",
            entity_type="product",
            entity_id=str(product_id),
            changes=json.dumps({"name": product.name, "slug": slug, "status": product.status}),
            created_at=datetime.now(UTC),
        )
    )

    from apps.api.src.domain.entitlements import increment_usage

    await increment_usage(db, store.tenant_id, "max_products")

    await db.commit()
    await catalog_cache.invalidate(store.slug)
    await index_product(db, product_id)

    result = {"data": {"id": str(product_id), "slug": slug}}

    # Store response for idempotency (24h TTL)
    if idempotency_key:
        await store_idempotency(db, idempotency_key, result)
        await db.commit()

    return result


@router.get("/{product_id}", dependencies=[Depends(require_permission("manage_products"))])
async def get_product(
    product_id: str,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    result = await db.execute(
        select(Product)
        .options(
            selectinload(Product.variants),
            selectinload(Product.images),
            selectinload(Product.brand),
            selectinload(Product.category),
        )
        .where(Product.id == _parse_uuid(product_id, "product_id"), Product.store_id == store.id)
    )
    product = result.unique().scalar_one_or_none()
    if not product:
        raise error_response("not_found.product", 404)

    return {
        "data": {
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
            "warranty": product.warranty,
            "model_compatible": product.model_compatible,
            "material": product.material,
            "protection_type": product.protection_type,
            "reinforced_edge": product.reinforced_edge,
            "accessories_included": product.accessories_included,
            "brand": {
                "id": str(product.brand.id),
                "name": product.brand.name,
            }
            if product.brand
            else None,
            "category": {
                "id": str(product.category.id),
                "name": product.category.name,
            }
            if product.category
            else None,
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
                    "promotional_price": float(v.promotional_price)
                    if v.promotional_price
                    else None,
                    "cost_price": float(v.cost_price) if v.cost_price else None,
                    "weight_grams": v.weight_grams,
                    "is_active": v.is_active,
                }
                for v in product.variants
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
    }


@router.patch("/{product_id}", dependencies=[Depends(require_permission("manage_products"))])
async def update_product(
    product_id: str,
    body: ProductUpdate,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
    current_user: User = Depends(require_auth),
) -> dict[str, Any]:
    result = await db.execute(
        select(Product).where(
            Product.id == _parse_uuid(product_id, "product_id"), Product.store_id == store.id
        )
    )
    product = result.scalar_one_or_none()
    if not product:
        raise error_response("not_found.product", 404)

    update_data = body.model_dump(exclude_unset=True)
    images_data = update_data.pop("images", None)
    variants_data = update_data.pop("variants", None)
    if update_data.get("brand_id") is not None:
        update_data["brand_id"] = await _require_store_ref(
            db, Brand, update_data["brand_id"], store, "brand_id"
        )
    if update_data.get("category_id") is not None:
        update_data["category_id"] = await _require_store_ref(
            db, Category, update_data["category_id"], store, "category_id"
        )

    for key, value in update_data.items():
        if value is not None:
            setattr(product, key, value)

    # Handle image updates
    if images_data is not None:
        for img_data in images_data:
            if img_data.get("id"):
                # Update existing image
                img_id = _parse_uuid(img_data["id"], "image_id")
                img_result = await db.execute(
                    select(ProductImage).where(
                        ProductImage.id == img_id,
                        ProductImage.product_id == product.id,
                    )
                )
                existing_img = img_result.scalar_one_or_none()
                if existing_img:
                    existing_img.url = img_data.get("url", existing_img.url)
                    existing_img.alt_text = img_data.get("alt_text", existing_img.alt_text)
                    existing_img.sort_order = img_data.get("sort_order", existing_img.sort_order)
                    existing_img.is_primary = img_data.get("is_primary", existing_img.is_primary)
            else:
                # Create new image
                new_img = ProductImage(
                    id=uuid4(),
                    product_id=product.id,
                    url=img_data.get("url", ""),
                    alt_text=img_data.get("alt_text", ""),
                    sort_order=img_data.get("sort_order", 0),
                    is_primary=img_data.get("is_primary", False),
                )
                db.add(new_img)

    # Handle variant updates
    if variants_data is not None:
        for var_data in variants_data:
            var_id = var_data.get("id")
            if var_id:
                # Update existing variant
                var_result = await db.execute(
                    select(ProductVariant).where(
                        ProductVariant.id == _parse_uuid(var_id, "variant_id"),
                        ProductVariant.product_id == product.id,
                    )
                )
                existing_var = var_result.scalar_one_or_none()
                if existing_var:
                    for field in (
                        "sku",
                        "name",
                        "color",
                        "storage",
                        "ram",
                        "condition",
                        "price",
                        "promotional_price",
                        "cost_price",
                        "weight_grams",
                        "stock_quantity",
                        "is_active",
                    ):
                        if field in var_data and var_data[field] is not None:
                            setattr(existing_var, field, var_data[field])
            else:
                # Create new variant
                new_var = ProductVariant(
                    id=uuid4(),
                    product_id=product.id,
                    store_id=store.id,
                    sku=var_data.get("sku", ""),
                    name=var_data.get("name", ""),
                    color=var_data.get("color", ""),
                    storage=var_data.get("storage", ""),
                    ram=var_data.get("ram", ""),
                    condition=var_data.get("condition", "new"),
                    price=var_data.get("price", 0),
                    promotional_price=var_data.get("promotional_price"),
                    cost_price=var_data.get("cost_price"),
                    weight_grams=var_data.get("weight_grams", 0),
                    is_active=var_data.get("is_active", True),
                )
                db.add(new_var)

    # Audit log
    db.add(
        AuditLog(
            store_id=store.id,
            user_id=current_user.id,
            action="product.updated",
            entity_type="product",
            entity_id=str(product.id),
            details={"changes": list(update_data.keys())},
            created_at=datetime.now(UTC),
        )
    )

    await db.commit()
    await catalog_cache.invalidate(store.slug)
    await index_product(db, product.id)

    # Invalidate dashboard cache (product status change may affect KPIs)
    await admin_cache.invalidate_dashboard(str(store.id))

    return {"data": {"id": str(product.id), "updated": True}}


@router.get(
    "/{product_id}/history",
    dependencies=[Depends(require_permission("manage_products"))],
)
async def product_history(
    product_id: str,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    from apps.api.src.infrastructure.db.models import AuditLog

    pid = str(_parse_uuid(product_id, "product_id"))
    rows = (
        (
            await db.execute(
                select(AuditLog)
                .where(
                    AuditLog.store_id == store.id,
                    AuditLog.entity_type == "product",
                    AuditLog.entity_id == pid,
                )
                .order_by(AuditLog.created_at.desc())
                .limit(50)
            )
        )
        .scalars()
        .all()
    )
    return {
        "data": [
            {
                "id": str(r.id),
                "action": r.action,
                "changes": r.changes,
                "user_id": str(r.user_id) if r.user_id else None,
                "created_at": r.created_at.isoformat() if r.created_at else "",
            }
            for r in rows
        ]
    }


@router.delete("/{product_id}", dependencies=[Depends(require_permission("manage_products"))])
async def delete_product(
    product_id: str,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
    current_user: User = Depends(require_auth),
) -> dict[str, Any]:
    result = await db.execute(
        select(Product).where(
            Product.id == _parse_uuid(product_id, "product_id"), Product.store_id == store.id
        )
    )
    product = result.scalar_one_or_none()
    if not product:
        raise error_response("not_found.product", 404)

    await db.delete(product)

    # Audit log
    db.add(
        AuditLog(
            store_id=store.id,
            user_id=current_user.id,
            action="product.deleted",
            entity_type="product",
            entity_id=product_id,
            details={"name": product.name, "slug": product.slug},
            created_at=datetime.now(UTC),
        )
    )

    await db.commit()
    await catalog_cache.invalidate(store.slug)
    await remove_product(product_id)

    # Invalidate dashboard cache
    await admin_cache.invalidate_dashboard(str(store.id))

    return {"data": {"id": product_id, "deleted": True}}


@router.post(
    "/{product_id}/duplicate",
    dependencies=[Depends(require_permission("manage_products"))],
)
async def duplicate_product(
    product_id: str,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    result = await db.execute(
        select(Product)
        .options(selectinload(Product.variants), selectinload(Product.images))
        .where(
            Product.id == _parse_uuid(product_id, "product_id"),
            Product.store_id == store.id,
        )
    )
    source = result.scalar_one_or_none()
    if not source:
        raise error_response("not_found.product", 404)

    new_id = uuid4()
    base_slug = f"{source.slug}-copia"
    slug = base_slug
    counter = 1
    while (
        await db.execute(select(Product).where(Product.slug == slug, Product.store_id == store.id))
    ).scalar_one_or_none():
        counter += 1
        slug = f"{base_slug}-{counter}"

    clone = Product(
        id=new_id,
        store_id=store.id,
        name=f"{source.name} (Cópia)",
        slug=slug,
        short_description=source.short_description,
        description=source.description,
        brand_id=source.brand_id,
        category_id=source.category_id,
        status="draft",
        is_featured=False,
        tags=source.tags,
        seo_title=source.seo_title,
        seo_description=source.seo_description,
        warranty=source.warranty,
        model_compatible=source.model_compatible,
        material=source.material,
        protection_type=source.protection_type,
        reinforced_edge=source.reinforced_edge,
        accessories_included=source.accessories_included,
    )
    db.add(clone)

    location = await _get_or_create_default_stock_location(db, store)

    for idx, v in enumerate(source.variants):
        new_variant = ProductVariant(
            id=uuid4(),
            product_id=new_id,
            store_id=store.id,
            sku=f"{v.sku}-COPY-{idx}",
            name=v.name,
            color=v.color,
            storage=v.storage,
            ram=v.ram,
            condition=v.condition,
            price=v.price,
            promotional_price=v.promotional_price,
            cost_price=v.cost_price,
            weight_grams=v.weight_grams,
            is_active=v.is_active,
        )
        db.add(new_variant)
        db.add(
            InventoryLevel(
                id=uuid4(),
                variant_id=new_variant.id,
                location_id=location.id,
                quantity=0,
                reserved_quantity=0,
            )
        )

    await db.commit()
    await catalog_cache.invalidate(store.slug)

    return {"data": {"id": str(new_id), "slug": slug}}


@router.get("/dashboard", dependencies=[Depends(require_permission("view_dashboard"))])
async def dashboard(
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    # Total products
    products_total = (
        await db.execute(
            select(func.count()).select_from(Product).where(Product.store_id == store.id)
        )
    ).scalar() or 0

    # Products published
    published = (
        await db.execute(
            select(func.count())
            .select_from(Product)
            .where(Product.status == "published", Product.store_id == store.id)
        )
    ).scalar() or 0

    # Total orders
    orders_total = (
        await db.execute(select(func.count()).select_from(Order).where(Order.store_id == store.id))
    ).scalar() or 0

    # Pending orders
    pending = (
        await db.execute(
            select(func.count())
            .select_from(Order)
            .where(Order.status == "pending_payment", Order.store_id == store.id)
        )
    ).scalar() or 0

    return {
        "data": {
            "products_total": products_total,
            "products_published": published,
            "orders_total": orders_total,
            "orders_pending": pending,
        }
    }


# ============================================================
# Variants
# ============================================================


class VariantUpdate(BaseModel):
    id: str | None = None
    sku: str | None = None
    name: str | None = None
    color: str | None = None
    storage: str | None = None
    ram: str | None = None
    condition: str | None = None
    price: float | None = None
    promotional_price: float | None = None
    cost_price: float | None = None
    weight_grams: int | None = None
    is_active: bool | None = None


@router.post(
    "/{product_id}/variants",
    dependencies=[Depends(require_permission("manage_products"))],
)
async def add_variant(
    product_id: str,
    body: VariantCreate,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    result = await db.execute(
        select(Product).where(
            Product.id == _parse_uuid(product_id, "product_id"),
            Product.store_id == store.id,
        )
    )
    product = result.scalar_one_or_none()
    if not product:
        raise error_response("not_found.product", 404)

    variant_id = uuid4()
    variant = ProductVariant(
        id=variant_id,
        product_id=_parse_uuid(product_id, "product_id"),
        store_id=store.id,
        sku=body.sku,
        name=body.name,
        color=body.color,
        storage=body.storage,
        ram=body.ram,
        condition=body.condition,
        price=body.price,
        promotional_price=body.promotional_price,
        cost_price=body.cost_price,
        weight_grams=body.weight_grams,
        is_active=True,
    )
    db.add(variant)

    # Create inventory level in this store's default location.
    location = await _get_or_create_default_stock_location(db, store)
    inventory = InventoryLevel(
        id=uuid4(),
        variant_id=variant_id,
        location_id=location.id,
        quantity=body.stock_quantity if body.stock_quantity is not None else 0,
        reserved_quantity=0,
    )
    db.add(inventory)

    await db.commit()
    await catalog_cache.invalidate(store.slug)
    await index_product(db, _parse_uuid(product_id, "product_id"))
    await db.refresh(variant)
    return {
        "data": {
            "id": str(variant.id),
            "sku": variant.sku,
            "name": variant.name,
            "color": variant.color,
            "storage": variant.storage,
            "ram": variant.ram,
            "condition": variant.condition,
            "price": float(variant.price),
            "promotional_price": float(variant.promotional_price)
            if variant.promotional_price
            else None,
            "cost_price": float(variant.cost_price) if variant.cost_price else None,
            "weight_grams": variant.weight_grams,
            "is_active": variant.is_active,
        }
    }


@router.patch(
    "/{product_id}/variants/{variant_id}",
    dependencies=[Depends(require_permission("manage_products"))],
)
async def update_variant(
    product_id: str,
    variant_id: str,
    body: VariantUpdate,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    result = await db.execute(
        select(ProductVariant)
        .join(Product)
        .where(
            ProductVariant.id == _parse_uuid(variant_id, "variant_id"),
            ProductVariant.product_id == _parse_uuid(product_id, "product_id"),
            Product.store_id == store.id,
        )
    )
    variant = result.scalar_one_or_none()
    if not variant:
        raise HTTPException(status_code=404, detail="Variant not found")

    update_data = body.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        if value is not None:
            setattr(variant, key, value)

    await db.commit()
    await catalog_cache.invalidate(store.slug)
    await index_product(db, _parse_uuid(product_id, "product_id"))
    await db.refresh(variant)
    return {
        "data": {
            "id": str(variant.id),
            "sku": variant.sku,
            "name": variant.name,
            "color": variant.color,
            "storage": variant.storage,
            "ram": variant.ram,
            "condition": variant.condition,
            "price": float(variant.price),
            "promotional_price": float(variant.promotional_price)
            if variant.promotional_price
            else None,
            "cost_price": float(variant.cost_price) if variant.cost_price else None,
            "weight_grams": variant.weight_grams,
            "is_active": variant.is_active,
        }
    }


@router.delete(
    "/{product_id}/variants/{variant_id}",
    dependencies=[Depends(require_permission("manage_products"))],
)
async def delete_variant(
    product_id: str,
    variant_id: str,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    result = await db.execute(
        select(ProductVariant)
        .join(Product)
        .where(
            ProductVariant.id == _parse_uuid(variant_id, "variant_id"),
            ProductVariant.product_id == _parse_uuid(product_id, "product_id"),
            Product.store_id == store.id,
        )
    )
    variant = result.scalar_one_or_none()
    if not variant:
        raise HTTPException(status_code=404, detail="Variant not found")

    # Soft delete by deactivating
    variant.is_active = False
    await db.commit()
    await catalog_cache.invalidate(store.slug)
    await index_product(db, _parse_uuid(product_id, "product_id"))

    return {"data": {"id": variant_id, "deactivated": True}}


@router.get(
    "/{product_id}/variants",
    dependencies=[Depends(require_permission("manage_products"))],
)
async def list_variants(
    product_id: str,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    result = await db.execute(
        select(ProductVariant)
        .join(Product)
        .where(
            ProductVariant.product_id == _parse_uuid(product_id, "product_id"),
            Product.store_id == store.id,
        )
    )
    variants = result.scalars().all()
    return {
        "data": [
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
                "cost_price": float(v.cost_price) if v.cost_price else None,
                "weight_grams": v.weight_grams,
                "is_active": v.is_active,
            }
            for v in variants
        ]
    }
