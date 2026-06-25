"""Store admin API."""

from __future__ import annotations

import json
import random
import re
from datetime import datetime
from typing import Any
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from apps.api.src.api.v1.dependencies.auth import (
    get_current_user,
    require_auth,
    require_permission,
    require_store,
)
from apps.api.src.api.v1.schemas.store import StoreCreate, StoreUpdate
from apps.api.src.core.database import get_db
from apps.api.src.domain.entitlements import check_store_limit, increment_usage
from apps.api.src.domain.stores.schemas import StoreSettings, parse_store_settings
from apps.api.src.infrastructure.cache.store_config import store_config_cache
from apps.api.src.infrastructure.db.models import (
    AuditLog,
    Order,
    Product,
    Store,
    TenantMember,
    User,
)

router = APIRouter(dependencies=[Depends(require_auth)])


def _serialize_store(
    s: Store,
    products_count: int = 0,
    orders_count: int = 0,
    last_order_at: datetime | None = None,
) -> dict[str, Any]:
    return {
        "id": str(s.id),
        "tenant_id": str(s.tenant_id),
        "name": s.name,
        "slug": s.slug,
        "domain": s.domain,
        "currency": s.currency,
        "timezone": s.timezone,
        "is_active": s.is_active,
        "created_at": s.created_at.isoformat() if s.created_at else None,
        "products_count": products_count,
        "orders_count": orders_count,
        "last_order_at": last_order_at.isoformat() if last_order_at else None,
    }


async def _store_metrics(db: AsyncSession, store_ids: list[UUID]) -> dict[UUID, dict[str, Any]]:
    """Fetch products_count, orders_count, last_order_at per store."""
    if not store_ids:
        return {}

    # Products count per store
    prod_rows = (
        await db.execute(
            select(Product.store_id, func.count(Product.id))
            .where(Product.store_id.in_(store_ids))
            .group_by(Product.store_id)
        )
    ).all()
    prod_map = {row[0]: row[1] for row in prod_rows}

    # Orders count + last order per store
    order_rows = (
        await db.execute(
            select(Order.store_id, func.count(Order.id), func.max(Order.created_at))
            .where(Order.store_id.in_(store_ids))
            .group_by(Order.store_id)
        )
    ).all()
    order_map = {row[0]: {"count": row[1], "last_at": row[2]} for row in order_rows}

    result: dict[UUID, dict[str, Any]] = {}
    for sid in store_ids:
        result[sid] = {
            "products_count": prod_map.get(sid, 0),
            "orders_count": order_map.get(sid, {}).get("count", 0),
            "last_order_at": order_map.get(sid, {}).get("last_at"),
        }
    return result


@router.get("/stores")
async def list_user_stores(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict[str, Any]:
    """Return all stores the current user has access to via tenant membership."""
    # Platform admins may inspect every store. Tenant owners/admins are also
    # marked is_admin, so regular admin users must still be scoped by membership.
    if current_user.role in {"super_admin", "platform_admin"}:
        result = await db.execute(
            select(Store).where(Store.is_active.is_(True)).order_by(Store.name)
        )
        stores = result.scalars().all()
    else:
        # Non-admin: filter by tenant membership
        memberships = (
            (
                await db.execute(
                    select(TenantMember).where(
                        TenantMember.user_id == current_user.id,
                    )
                )
            )
            .scalars()
            .all()
        )
        tenant_ids = [m.tenant_id for m in memberships]
        if not tenant_ids:
            return {"data": []}
        result = await db.execute(
            select(Store)
            .where(Store.tenant_id.in_(tenant_ids), Store.is_active.is_(True))
            .order_by(Store.name)
        )
        stores = result.scalars().all()

    # Fetch metrics for all stores in batch
    store_ids = [s.id for s in stores]
    metrics = await _store_metrics(db, store_ids)

    return {
        "data": [
            _serialize_store(
                s,
                products_count=metrics.get(s.id, {}).get("products_count", 0),
                orders_count=metrics.get(s.id, {}).get("orders_count", 0),
                last_order_at=metrics.get(s.id, {}).get("last_order_at"),
            )
            for s in stores
        ]
    }


@router.get(
    "/stores/{store_id}/settings",
    dependencies=[Depends(require_permission("store:settings:write"))],
)
async def get_store_settings(
    store_id: UUID,
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    """Return validated storefront theme/merch settings for current store."""
    if store.id != store_id:
        raise HTTPException(status_code=404, detail="Store not found")

    try:
        current_settings = json.loads(store.settings) if store.settings else {}
    except json.JSONDecodeError:
        current_settings = {}

    settings = parse_store_settings(current_settings)
    return {
        "data": {
            "id": str(store.id),
            "name": store.name,
            "slug": store.slug,
            "domain": store.domain,
            "currency": store.currency,
            "timezone": store.timezone,
            "is_active": store.is_active,
            "settings": settings.model_dump(mode="json"),
        }
    }


@router.patch(
    "/stores/{store_id}/settings",
    dependencies=[Depends(require_permission("store:settings:write"))],
)
async def update_store_settings(
    store_id: UUID,
    body: StoreSettings,
    store: Store = Depends(require_store),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    """Validate and persist storefront theme/merch settings for current store."""
    if store.id != store_id:
        raise HTTPException(status_code=404, detail="Store not found")

    payload = body.model_dump(mode="json")
    store.settings = json.dumps(payload)
    await db.commit()
    await db.refresh(store)
    await store_config_cache.invalidate(store.slug)

    return {
        "data": {
            "id": str(store.id),
            "name": store.name,
            "slug": store.slug,
            "domain": store.domain,
            "currency": store.currency,
            "timezone": store.timezone,
            "is_active": store.is_active,
            "settings": payload,
        }
    }


# ============================================================
# Store CRUD
# ============================================================


async def _generate_unique_slug(db: AsyncSession, name: str) -> str:
    """Generate a unique slug from store name, appending random digits on conflict."""
    base = re.sub(r'[^a-z0-9]+', '-', name.lower()).strip('-')
    slug = base
    while True:
        existing = (
            await db.execute(select(Store.id).where(Store.slug == slug).limit(1))
        ).scalar_one_or_none()
        if existing is None:
            return slug
        slug = f"{base}-{random.randint(1000, 9999)}"


@router.post(
    "/stores",
    dependencies=[Depends(require_permission("manage_settings"))],
    status_code=201,
)
async def create_store(
    body: StoreCreate,
    request: Request,
    store: Store = Depends(require_store),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict[str, Any]:
    """Create a new store under the current tenant."""
    await check_store_limit(db, store.tenant_id)

    # Resolve slug
    if body.slug:
        existing = (
            await db.execute(select(Store.id).where(Store.slug == body.slug).limit(1))
        ).scalar_one_or_none()
        if existing is not None:
            raise HTTPException(status_code=409, detail="Slug already in use")
        slug = body.slug
    else:
        slug = await _generate_unique_slug(db, body.name)

    store_id = uuid4()
    new_store = Store(
        id=store_id,
        tenant_id=store.tenant_id,
        name=body.name,
        slug=slug,
        domain=body.domain,
        currency=body.currency,
        timezone=body.timezone,
    )
    db.add(new_store)

    db.add(
        AuditLog(
            store_id=store_id,
            user_id=current_user.id,
            action="store.created",
            entity_type="store",
            entity_id=str(store_id),
            changes=json.dumps({"name": body.name, "slug": slug}),
            ip_address=request.client.host if request.client else "",
        )
    )

    await increment_usage(db, store.tenant_id, "max_stores")

    await db.commit()
    await db.refresh(new_store)

    return {"data": _serialize_store(new_store)}


@router.patch(
    "/stores/{store_id}",
    dependencies=[Depends(require_permission("manage_settings"))],
)
async def update_store(
    store_id: UUID,
    body: StoreUpdate,
    request: Request,
    store: Store = Depends(require_store),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict[str, Any]:
    """Update store metadata (name, slug, domain, currency, timezone)."""
    target = (
        await db.execute(
            select(Store).where(Store.id == store_id, Store.tenant_id == store.tenant_id)
        )
    ).scalar_one_or_none()
    if target is None:
        raise HTTPException(status_code=404, detail="Store not found")

    update_data = body.model_dump(exclude_unset=True)
    if not update_data:
        raise HTTPException(status_code=422, detail="No fields to update")

    # Validate slug uniqueness if changed
    if "slug" in update_data and update_data["slug"] != target.slug:
        existing = (
            await db.execute(
                select(Store.id).where(Store.slug == update_data["slug"]).limit(1)
            )
        ).scalar_one_or_none()
        if existing is not None:
            raise HTTPException(status_code=409, detail="Slug already in use")

    for field, value in update_data.items():
        setattr(target, field, value)

    db.add(
        AuditLog(
            store_id=store_id,
            user_id=current_user.id,
            action="store.updated",
            entity_type="store",
            entity_id=str(store_id),
            changes=json.dumps({"fields": list(update_data.keys())}),
            ip_address=request.client.host if request.client else "",
        )
    )

    await db.commit()
    await db.refresh(target)

    metrics = await _store_metrics(db, [target.id])
    m = metrics.get(target.id, {})
    return {
        "data": _serialize_store(
            target,
            products_count=m.get("products_count", 0),
            orders_count=m.get("orders_count", 0),
            last_order_at=m.get("last_order_at"),
        )
    }


@router.delete(
    "/stores/{store_id}",
    dependencies=[Depends(require_permission("manage_settings"))],
)
async def delete_store(
    store_id: UUID,
    request: Request,
    store: Store = Depends(require_store),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict[str, Any]:
    """Soft-delete a store (set is_active=False). Cannot delete last active store."""
    target = (
        await db.execute(
            select(Store).where(Store.id == store_id, Store.tenant_id == store.tenant_id)
        )
    ).scalar_one_or_none()
    if target is None:
        raise HTTPException(status_code=404, detail="Store not found")

    if not target.is_active:
        raise HTTPException(status_code=400, detail="Store already inactive")

    # Cannot delete last active store
    active_count = (
        await db.execute(
            select(func.count(Store.id)).where(
                Store.tenant_id == store.tenant_id,
                Store.is_active.is_(True),
            )
        )
    ).scalar() or 0
    if active_count <= 1:
        raise HTTPException(
            status_code=400,
            detail="Cannot delete the last active store of the tenant",
        )

    target.is_active = False

    db.add(
        AuditLog(
            store_id=store_id,
            user_id=current_user.id,
            action="store.deleted",
            entity_type="store",
            entity_id=str(store_id),
            changes=json.dumps({"name": target.name, "slug": target.slug}),
            ip_address=request.client.host if request.client else "",
        )
    )

    await db.commit()

    return {"data": {"id": str(store_id), "deleted": True}}
