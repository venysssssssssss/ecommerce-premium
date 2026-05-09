from __future__ import annotations

from typing import Any
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from apps.api.src.core.database import get_db
from apps.api.src.infrastructure.db.models import Category

router = APIRouter()


class CategoryCreate(BaseModel):
    name: str
    slug: str = ""
    description: str = ""
    parent_id: str | None = None
    sort_order: int = 0
    is_active: bool = True
    seo_title: str = ""
    seo_description: str = ""


class CategoryUpdate(BaseModel):
    name: str | None = None
    description: str | None = None
    parent_id: str | None = None
    sort_order: int | None = None
    is_active: bool | None = None
    seo_title: str | None = None
    seo_description: str | None = None


@router.get("/categories")
async def list_categories(
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    result = await db.execute(
        select(Category).order_by(Category.sort_order)
    )
    categories = result.scalars().all()
    return {
        "data": [
            {
                "id": str(c.id),
                "name": c.name,
                "slug": c.slug,
                "description": c.description,
                "parent_id": str(c.parent_id) if c.parent_id else None,
                "sort_order": c.sort_order,
                "is_active": c.is_active,
                "seo_title": c.seo_title,
                "seo_description": c.seo_description,
                "product_count": 0,
                "created_at": c.created_at.isoformat(),
            }
            for c in categories
        ]
    }


@router.post("/categories")
async def create_category(
    body: CategoryCreate,
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    slug = body.slug or body.name.lower().replace(" ", "-")
    cat = Category(
        id=uuid4(),
        name=body.name,
        slug=slug,
        description=body.description,
        parent_id=UUID(body.parent_id) if body.parent_id else None,
        sort_order=body.sort_order,
        is_active=body.is_active,
        seo_title=body.seo_title,
        seo_description=body.seo_description,
    )
    db.add(cat)
    await db.commit()
    return {"data": {"id": str(cat.id), "slug": slug}}


@router.patch("/categories/{category_id}")
async def update_category(
    category_id: str,
    body: CategoryUpdate,
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    result = await db.execute(
        select(Category).where(Category.id == UUID(category_id))
    )
    cat = result.scalar_one_or_none()
    if not cat:
        raise HTTPException(status_code=404, detail="Category not found")

    update_data = body.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        if value is not None:
            setattr(cat, key, value)
    await db.commit()
    return {"data": {"id": str(cat.id), "updated": True}}


@router.delete("/categories/{category_id}")
async def delete_category(
    category_id: str,
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    result = await db.execute(
        select(Category).where(Category.id == UUID(category_id))
    )
    cat = result.scalar_one_or_none()
    if not cat:
        raise HTTPException(status_code=404, detail="Category not found")
    await db.delete(cat)
    await db.commit()
    return {"data": {"id": category_id, "deleted": True}}
