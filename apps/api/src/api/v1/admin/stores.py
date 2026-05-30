"""Store admin API."""

from __future__ import annotations

import json
from typing import Any
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from apps.api.src.api.v1.dependencies.auth import (
    get_current_user,
    require_auth,
    require_permission,
    require_store,
)
from apps.api.src.core.database import get_db
from apps.api.src.domain.stores.schemas import StoreSettings, parse_store_settings
from apps.api.src.infrastructure.cache.store_config import store_config_cache
from apps.api.src.infrastructure.db.models import Store, TenantMember, User

router = APIRouter(dependencies=[Depends(require_auth)])


@router.get("/stores")
async def list_user_stores(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict[str, Any]:
    """Return all stores the current user has access to via tenant membership."""
    # Admin users see all active stores
    if current_user.is_admin:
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

    return {
        "data": [
            {
                "id": str(s.id),
                "tenant_id": str(s.tenant_id),
                "name": s.name,
                "slug": s.slug,
                "domain": s.domain,
                "currency": s.currency,
                "timezone": s.timezone,
                "is_active": s.is_active,
            }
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
