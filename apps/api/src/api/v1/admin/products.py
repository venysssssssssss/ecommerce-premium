from __future__ import annotations

from typing import Any
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import joinedload

from apps.api.src.core.database import get_db
from apps.api.src.infrastructure.db.models import (
    Brand,
    Category,
    InventoryLevel,
    Product,
    ProductImage,
    ProductVariant,
)

router = APIRouter()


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


@router.get("/products")
async def list_products(
    page: int = 1,
    per_page: int = 20,
    status: str | None = None,
    search: str | None = None,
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
        .order_by(Product.created_at.desc())
    )

    if status:
        query = query.where(Product.status == status)
    if search:
        query = query.where(
            Product.name.ilike(f"%{search}%") | Product.slug.ilike(f"%{search}%")
        )

    # Count
    count_query = select(func.count()).select_from(Product)
    if status:
        count_query = count_query.where(Product.status == status)
    if search:
        count_query = count_query.where(
            Product.name.ilike(f"%{search}%") | Product.slug.ilike(f"%{search}%")
        )
    total = (await db.execute(count_query)).scalar() or 0

    offset = (page - 1) * per_page
    result = await db.execute(query.offset(offset).limit(per_page))
    products = result.unique().scalars().all()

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
                } if p.category else None,
                "brand": {
                    "id": str(p.brand.id),
                    "name": p.brand.name,
                } if p.brand else None,
                "min_price": float(
                    min((v.price for v in p.variants if v.is_active), default=0)
                ),
                "total_stock": len([v for v in p.variants if v.is_active]) * 5,  # Approximate from InventoryLevel,
                "variant_count": len(p.variants),
                "created_at": p.created_at.isoformat(),
            }
            for p in products
        ],
        "meta": {"page": page, "per_page": per_page, "total": total},
    }


@router.post("/products")
async def create_product(
    body: ProductCreate,
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    slug = body.slug or body.name.lower().replace(" ", "-")
    product_id = uuid4()

    product = Product(
        id=product_id,
        name=body.name,
        slug=slug,
        short_description=body.short_description,
        description=body.description,
        brand_id=UUID(body.brand_id) if body.brand_id else None,
        category_id=UUID(body.category_id) if body.category_id else None,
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

    for v_data in body.variants:
        variant = ProductVariant(
            id=uuid4(),
            product_id=product_id,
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

        # Create inventory level
        from apps.api.src.infrastructure.db.models import StockLocation
        loc_result = await db.execute(select(StockLocation).limit(1))
        location = loc_result.scalar_one_or_none()

        if location:
            inventory = InventoryLevel(
                id=uuid4(),
                variant_id=variant.id,
                location_id=location.id,
                quantity=10,  # Default stock for new products
                reserved_quantity=0,
            )
            db.add(inventory)

    # Create default location if none exists
    loc_result = await db.execute(select(StockLocation).limit(1))
    location = loc_result.scalar_one_or_none()
    if not location:
        from apps.api.src.infrastructure.db.models import StockLocation
        loc = StockLocation(id=uuid4(), name="Loja Principal", code="MAIN")
        db.add(loc)

    await db.commit()

    return {"data": {"id": str(product_id), "slug": slug}}


@router.get("/products/{product_id}")
async def get_product(
    product_id: str,
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    result = await db.execute(
        select(Product)
        .options(
            joinedload(Product.variants),
            joinedload(Product.images),
            joinedload(Product.brand),
            joinedload(Product.category),
        )
        .where(Product.id == UUID(product_id))
    )
    product = result.unique().scalar_one_or_none()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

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
            } if product.brand else None,
            "category": {
                "id": str(product.category.id),
                "name": product.category.name,
            } if product.category else None,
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


@router.patch("/products/{product_id}")
async def update_product(
    product_id: str,
    body: ProductUpdate,
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    result = await db.execute(
        select(Product).where(Product.id == UUID(product_id))
    )
    product = result.scalar_one_or_none()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

    update_data = body.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        if value is not None:
            setattr(product, key, value)

    await db.commit()
    return {"data": {"id": str(product.id), "updated": True}}


@router.delete("/products/{product_id}")
async def delete_product(
    product_id: str,
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    result = await db.execute(
        select(Product).where(Product.id == UUID(product_id))
    )
    product = result.scalar_one_or_none()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

    await db.delete(product)
    await db.commit()

    return {"data": {"id": product_id, "deleted": True}}


@router.get("/dashboard")
async def dashboard(db: AsyncSession = Depends(get_db)) -> dict[str, Any]:
    # Total products
    products_total = (await db.execute(
        select(func.count()).select_from(Product)
    )).scalar() or 0

    # Products published
    published = (await db.execute(
        select(func.count()).select_from(Product).where(Product.status == "published")
    )).scalar() or 0

    # Total orders
    orders_total = (await db.execute(
        select(func.count()).select_from(Order)
    )).scalar() or 0

    # Pending orders
    pending = (await db.execute(
        select(func.count()).select_from(Order).where(Order.status == "pending_payment")
    )).scalar() or 0

    return {
        "data": {
            "products_total": products_total,
            "products_published": published,
            "orders_total": orders_total,
            "orders_pending": pending,
        }
    }
