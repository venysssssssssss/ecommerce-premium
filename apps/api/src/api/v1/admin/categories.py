from __future__ import annotations

from datetime import UTC, datetime
from typing import Any
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from apps.api.src.api.v1.dependencies.auth import require_auth, require_permission, require_store
from apps.api.src.core.database import get_db
from apps.api.src.core.error_messages import error_response
from apps.api.src.infrastructure.cache.admin_cache import admin_cache
from apps.api.src.infrastructure.db.models import AuditLog, Category, Store, User

router = APIRouter(dependencies=[Depends(require_auth)])


class CategoryCreate(BaseModel):
    name: str
    slug: str = ""
    description: str = ""
    parent_id: str | None = None
    image_url: str = ""
    seo_title: str = ""
    seo_description: str = ""
    sort_order: int = 0
    is_active: bool = True


class CategoryUpdate(BaseModel):
    name: str | None = None
    slug: str | None = None
    description: str | None = None
    parent_id: str | None = None
    image_url: str | None = None
    seo_title: str | None = None
    seo_description: str | None = None
    sort_order: int | None = None
    is_active: bool | None = None


@router.get("", dependencies=[Depends(require_permission("manage_categories"))])
async def list_categories(
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    # Try Redis cache first (300s TTL for tree rendering)
    cached = await admin_cache.get_category_tree(str(store.id))
    if cached is not None:
        return cached

    result = await db.execute(
        select(Category).where(Category.store_id == store.id).order_by(Category.sort_order)
    )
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
                "is_active": c.is_active,
                "seo_title": c.seo_title,
                "seo_description": c.seo_description,
                "product_count": 0,
                "created_at": c.created_at.isoformat(),
            }
            for c in categories
        ]
    }


@router.get("/tree", dependencies=[Depends(require_permission("manage_categories"))])
async def category_tree(
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    """Return full category tree for admin."""
    result = await db.execute(
        select(Category)
        .where(Category.store_id == store.id)
        .order_by(Category.sort_order, Category.name)
    )
    all_cats = result.scalars().all()

    cat_map: dict[str, dict] = {}
    for c in all_cats:
        cat_map[str(c.id)] = {
            "id": str(c.id),
            "name": c.name,
            "slug": c.slug,
            "description": c.description,
            "image_url": c.image_url,
            "parent_id": str(c.parent_id) if c.parent_id else None,
            "sort_order": c.sort_order,
            "is_active": c.is_active,
            "seo_title": c.seo_title,
            "seo_description": c.seo_description,
            "children": [],
        }

    tree = []
    for c in all_cats:
        entry = cat_map[str(c.id)]
        if c.parent_id and str(c.parent_id) in cat_map:
            cat_map[str(c.parent_id)]["children"].append(entry)
        else:
            tree.append(entry)

    # Cache the tree view (300s TTL)
    tree_result = {"data": tree}
    await admin_cache.set_category_tree(str(store.id), tree_result)
    return tree_result


@router.post("", dependencies=[Depends(require_permission("manage_categories"))])
async def create_category(
    body: CategoryCreate,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
    current_user: User = Depends(require_auth),
) -> dict[str, Any]:
    slug = body.slug or body.name.lower().replace(" ", "-").replace(".", "-")

    existing = await db.execute(
        select(Category).where(Category.slug == slug, Category.store_id == store.id)
    )
    if existing.scalar_one_or_none():
        raise error_response("conflict.slug_exists", 409)

    parent_id = UUID(body.parent_id) if body.parent_id else None
    if parent_id:
        parent = await db.execute(
            select(Category).where(Category.id == parent_id, Category.store_id == store.id)
        )
        if not parent.scalar_one_or_none():
            raise error_response("not_found.category", 404)

    cat = Category(
        id=uuid4(),
        store_id=store.id,
        name=body.name,
        slug=slug,
        description=body.description,
        parent_id=parent_id,
        image_url=body.image_url,
        seo_title=body.seo_title or body.name,
        seo_description=body.seo_description,
        sort_order=body.sort_order,
        is_active=body.is_active,
    )
    db.add(cat)

    # Audit log
    db.add(
        AuditLog(
            store_id=store.id,
            user_id=current_user.id,
            action="category.created",
            entity_type="category",
            entity_id=str(cat.id),
            details={"name": cat.name, "slug": cat.slug},
            created_at=datetime.now(UTC),
        )
    )

    await db.commit()
    await db.refresh(cat)

    # Invalidate category tree cache
    await admin_cache.invalidate_category_tree(str(store.id))

    return {
        "data": {
            "id": str(cat.id),
            "name": cat.name,
            "slug": cat.slug,
            "description": cat.description,
            "image_url": cat.image_url,
            "parent_id": str(cat.parent_id) if cat.parent_id else None,
            "sort_order": cat.sort_order,
            "is_active": cat.is_active,
            "seo_title": cat.seo_title,
            "seo_description": cat.seo_description,
        }
    }


@router.get("/{category_id}", dependencies=[Depends(require_permission("manage_categories"))])
async def get_category(
    category_id: str,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    result = await db.execute(
        select(Category).where(Category.id == UUID(category_id), Category.store_id == store.id)
    )
    cat = result.scalar_one_or_none()
    if not cat:
        raise error_response("not_found.category", 404)
    return {
        "data": {
            "id": str(cat.id),
            "name": cat.name,
            "slug": cat.slug,
            "description": cat.description,
            "image_url": cat.image_url,
            "parent_id": str(cat.parent_id) if cat.parent_id else None,
            "sort_order": cat.sort_order,
            "is_active": cat.is_active,
            "seo_title": cat.seo_title,
            "seo_description": cat.seo_description,
        }
    }


@router.patch("/{category_id}", dependencies=[Depends(require_permission("manage_categories"))])
async def update_category(
    category_id: str,
    body: CategoryUpdate,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
    current_user: User = Depends(require_auth),
) -> dict[str, Any]:
    result = await db.execute(
        select(Category).where(Category.id == UUID(category_id), Category.store_id == store.id)
    )
    cat = result.scalar_one_or_none()
    if not cat:
        raise error_response("not_found.category", 404)

    update_data = body.model_dump(exclude_unset=True)
    if "parent_id" in update_data:
        raw = update_data["parent_id"]
        update_data["parent_id"] = UUID(raw) if raw and raw != "null" else None

    for key, value in update_data.items():
        if value is not None:
            setattr(cat, key, value)

    db.add(
        AuditLog(
            store_id=store.id,
            user_id=current_user.id,
            action="category.updated",
            entity_type="category",
            entity_id=str(cat.id),
            details={"changes": list(update_data.keys())},
            created_at=datetime.now(UTC),
        )
    )

    await db.commit()
    await db.refresh(cat)

    # Invalidate category tree cache
    await admin_cache.invalidate_category_tree(str(store.id))

    return {"data": {"id": str(cat.id), "updated": True}}


@router.delete("/{category_id}", dependencies=[Depends(require_permission("manage_categories"))])
async def delete_category(
    category_id: str,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
    current_user: User = Depends(require_auth),
) -> dict[str, Any]:
    result = await db.execute(
        select(Category).where(Category.id == UUID(category_id), Category.store_id == store.id)
    )
    cat = result.scalar_one_or_none()
    if not cat:
        raise error_response("not_found.category", 404)

    # Check for subcategories (scoped to same store)
    child_count = await db.execute(
        select(func.count())
        .select_from(Category)
        .where(
            Category.parent_id == UUID(category_id),
            Category.store_id == store.id,
        )
    )
    if (child_count.scalar() or 0) > 0:
        raise error_response("conflict.category_has_children", 400)

    # Check for products
    from apps.api.src.infrastructure.db.models import Product

    prod_count = await db.execute(
        select(func.count())
        .select_from(Product)
        .where(
            Product.category_id == UUID(category_id),
            Product.store_id == store.id,
        )
    )
    if (prod_count.scalar() or 0) > 0:
        raise error_response("conflict.category_has_products", 400)

    await db.delete(cat)
    db.add(
        AuditLog(
            store_id=store.id,
            user_id=current_user.id,
            action="category.deleted",
            entity_type="category",
            entity_id=category_id,
            details={"name": cat.name, "slug": cat.slug},
            created_at=datetime.now(UTC),
        )
    )

    await db.commit()

    # Invalidate category tree cache
    await admin_cache.invalidate_category_tree(str(store.id))

    return {"data": {"id": category_id, "deleted": True}}
