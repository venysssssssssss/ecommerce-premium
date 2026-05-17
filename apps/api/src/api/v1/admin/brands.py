from __future__ import annotations

from typing import Any
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException, UploadFile
from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from apps.api.src.api.v1.dependencies.auth import require_auth, require_permission, require_store
from apps.api.src.core.database import get_db
from apps.api.src.infrastructure.db.models import Brand, Store
from apps.api.src.infrastructure.services.minio_client import minio_storage

router = APIRouter(dependencies=[Depends(require_auth)])

ALLOWED_IMAGE_TYPES = {"image/jpeg", "image/png", "image/webp", "image/avif"}
MAX_IMAGE_SIZE = 10 * 1024 * 1024  # 10MB


class BrandCreate(BaseModel):
    name: str
    slug: str = ""
    description: str = ""
    is_active: bool = True


class BrandUpdate(BaseModel):
    name: str | None = None
    slug: str | None = None
    description: str | None = None
    is_active: bool | None = None


# ============================================================
# CRUD
# ============================================================


@router.get("", dependencies=[Depends(require_permission("manage_brands"))])
async def list_brands(
    page: int = 1,
    per_page: int = 20,
    search: str | None = None,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    query = select(Brand).where(Brand.store_id == store.id).order_by(Brand.name)

    if search:
        query = query.where(Brand.name.ilike(f"%{search}%") | Brand.slug.ilike(f"%{search}%"))

    count_query = select(func.count()).select_from(Brand).where(Brand.store_id == store.id)
    if search:
        count_query = count_query.where(
            Brand.name.ilike(f"%{search}%") | Brand.slug.ilike(f"%{search}%")
        )

    total = (await db.execute(count_query)).scalar() or 0
    offset = (page - 1) * per_page
    result = await db.execute(query.offset(offset).limit(per_page))
    brands = result.scalars().all()

    return {
        "data": [_brand_to_dict(b) for b in brands],
        "meta": {"page": page, "per_page": per_page, "total": total},
    }


@router.get("/all", dependencies=[Depends(require_permission("manage_brands"))])
async def list_all_brands(
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    """Return all active brands (for dropdowns)."""
    result = await db.execute(
        select(Brand)
        .where(Brand.store_id == store.id, Brand.is_active.is_(True))
        .order_by(Brand.name)
    )
    brands = result.scalars().all()
    return {"data": [_brand_to_dict(b) for b in brands]}


@router.post("", dependencies=[Depends(require_permission("manage_brands"))])
async def create_brand(
    body: BrandCreate,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    slug = body.slug or body.name.lower().replace(" ", "-").replace(".", "-")

    existing = await db.execute(select(Brand).where(Brand.slug == slug, Brand.store_id == store.id))
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=409, detail=f"Brand slug '{slug}' already exists")

    brand = Brand(
        id=uuid4(),
        store_id=store.id,
        name=body.name,
        slug=slug,
        description=body.description,
        is_active=body.is_active,
    )
    db.add(brand)
    await db.commit()
    await db.refresh(brand)

    return {"data": _brand_to_dict(brand)}


@router.get("/{brand_id}", dependencies=[Depends(require_permission("manage_brands"))])
async def get_brand(
    brand_id: str,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    result = await db.execute(
        select(Brand).where(Brand.id == UUID(brand_id), Brand.store_id == store.id)
    )
    brand = result.scalar_one_or_none()
    if not brand:
        raise HTTPException(status_code=404, detail="Brand not found")
    return {"data": _brand_to_dict(brand)}


@router.patch("/{brand_id}", dependencies=[Depends(require_permission("manage_brands"))])
async def update_brand(
    brand_id: str,
    body: BrandUpdate,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    result = await db.execute(
        select(Brand).where(Brand.id == UUID(brand_id), Brand.store_id == store.id)
    )
    brand = result.scalar_one_or_none()
    if not brand:
        raise HTTPException(status_code=404, detail="Brand not found")

    update_data = body.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        if value is not None:
            setattr(brand, key, value)

    await db.commit()
    await db.refresh(brand)
    return {"data": _brand_to_dict(brand)}


@router.delete("/{brand_id}", dependencies=[Depends(require_permission("manage_brands"))])
async def delete_brand(
    brand_id: str,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    result = await db.execute(
        select(Brand).where(Brand.id == UUID(brand_id), Brand.store_id == store.id)
    )
    brand = result.scalar_one_or_none()
    if not brand:
        raise HTTPException(status_code=404, detail="Brand not found")

    # Check if brand has products
    from apps.api.src.infrastructure.db.models import Product

    product_count = await db.execute(
        select(func.count())
        .select_from(Product)
        .where(
            Product.brand_id == UUID(brand_id),
            Product.store_id == store.id,
        )
    )
    if (product_count.scalar() or 0) > 0:
        raise HTTPException(
            status_code=400,
            detail="Cannot delete brand with associated products. Reassign products first.",
        )

    await db.delete(brand)
    await db.commit()
    return {"data": {"id": brand_id, "deleted": True}}


# ============================================================
# Logo Upload
# ============================================================


@router.post("/{brand_id}/logo", dependencies=[Depends(require_permission("manage_brands"))])
async def upload_brand_logo(
    brand_id: str,
    file: UploadFile,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    result = await db.execute(
        select(Brand).where(Brand.id == UUID(brand_id), Brand.store_id == store.id)
    )
    brand = result.scalar_one_or_none()
    if not brand:
        raise HTTPException(status_code=404, detail="Brand not found")

    if file.content_type and file.content_type not in ALLOWED_IMAGE_TYPES:
        raise HTTPException(status_code=400, detail="Invalid image type")

    contents = await file.read()
    if len(contents) > MAX_IMAGE_SIZE:
        raise HTTPException(status_code=400, detail="File too large (max 10MB)")

    url = await minio_storage.upload(
        contents,
        content_type=file.content_type or "image/jpeg",
        prefix="brands",
        object_name=f"{brand.slug}-logo",
    )

    brand.logo_url = url
    await db.commit()

    return {"data": {"logo_url": url}}


# ============================================================
# Helpers
# ============================================================


def _brand_to_dict(brand: Brand) -> dict[str, Any]:
    return {
        "id": str(brand.id),
        "name": brand.name,
        "slug": brand.slug,
        "description": brand.description,
        "logo_url": brand.logo_url,
        "is_active": brand.is_active,
        "created_at": brand.created_at.isoformat(),
        "updated_at": brand.updated_at.isoformat(),
    }
