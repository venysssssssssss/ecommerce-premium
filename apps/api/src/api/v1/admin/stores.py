"""List stores accessible by the current user."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from apps.api.src.api.v1.dependencies.auth import get_current_user, require_auth
from apps.api.src.core.database import get_db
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
