"""Tenant / store access dependencies for multi-tenant SaaS."""

from __future__ import annotations

from uuid import UUID

from fastapi import Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from apps.api.src.api.v1.dependencies.auth import get_current_store, require_auth
from apps.api.src.core.database import get_db
from apps.api.src.infrastructure.db.models import Store, TenantMember, User


async def get_tenant_member(
    user: User,
    tenant_id: UUID,
    db: AsyncSession,
) -> TenantMember | None:
    result = await db.execute(
        select(TenantMember).where(
            TenantMember.user_id == user.id,
            TenantMember.tenant_id == tenant_id,
        )
    )
    return result.scalar_one_or_none()


async def require_store_access(
    current_user: User = Depends(require_auth),
    current_store: Store | None = Depends(get_current_store),
    db: AsyncSession = Depends(get_db),
) -> Store:
    """Require valid store header AND user membership in store's tenant."""
    if current_store is None:
        raise HTTPException(status_code=400, detail="X-Store-Slug header is required")

    if current_user.is_platform_admin:
        return current_store

    member = await get_tenant_member(current_user, current_store.tenant_id, db)
    if member is None:
        raise HTTPException(status_code=403, detail="No access to this store")

    return current_store


async def get_effective_role(
    user: User,
    store: Store,
    db: AsyncSession,
) -> str:
    """Return tenant member role for store, or user.role as fallback."""
    if user.is_platform_admin:
        return "admin"
    member = await get_tenant_member(user, store.tenant_id, db)
    if member:
        return member.role
    return user.role


async def require_tenant_owner(
    current_user: User = Depends(require_auth),
    current_store: Store | None = Depends(get_current_store),
    db: AsyncSession = Depends(get_db),
) -> User:
    """Require that current user is owner of the tenant."""
    if current_store is None:
        raise HTTPException(status_code=400, detail="X-Store-Slug header is required")

    if current_user.is_platform_admin:
        return current_user

    member = await get_tenant_member(current_user, current_store.tenant_id, db)
    if member is None or member.role != "owner":
        raise HTTPException(status_code=403, detail="Owner role required")

    return current_user
