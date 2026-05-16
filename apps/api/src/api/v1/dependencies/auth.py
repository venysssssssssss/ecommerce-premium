from __future__ import annotations

from uuid import UUID

from fastapi import Depends, Header, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from apps.api.src.core.database import get_db
from apps.api.src.core.security import has_permission, verify_token
from apps.api.src.infrastructure.db.models import Store, Tenant, TenantMember, User


async def get_current_store(
    x_store_slug: str | None = Header(None, alias="X-Store-Slug"),
    db: AsyncSession = Depends(get_db),
) -> Store | None:
    """Extract store from header. For public endpoints."""
    if not x_store_slug:
        return None
    result = await db.execute(
        select(Store).where(Store.slug == x_store_slug, Store.is_active.is_(True))
    )
    return result.scalar_one_or_none()


async def get_current_tenant(
    x_tenant_id: str | None = Header(None, alias="X-Tenant-Id"),
    db: AsyncSession = Depends(get_db),
) -> Tenant | None:
    """Extract tenant from header. For admin endpoints."""
    if not x_tenant_id:
        return None
    try:
        tid = UUID(x_tenant_id)
    except ValueError:
        return None
    result = await db.execute(select(Tenant).where(Tenant.id == tid, Tenant.is_active.is_(True)))
    return result.scalar_one_or_none()


async def get_current_user(
    authorization: str | None = Header(None, alias="Authorization"),
    db: AsyncSession = Depends(get_db),
) -> User | None:
    """Extract user from JWT Bearer token."""
    if not authorization or not authorization.startswith("Bearer "):
        return None
    try:
        token = authorization.removeprefix("Bearer ")
        claims = verify_token(token)
        user_id = UUID(claims["sub"])
        result = await db.execute(select(User).where(User.id == user_id, User.is_active.is_(True)))
        return result.scalar_one_or_none()
    except Exception:
        return None


async def require_auth(
    current_user: User | None = Depends(get_current_user),
) -> User:
    if current_user is None:
        raise HTTPException(status_code=401, detail="Authentication required")
    return current_user


def require_permission(permission: str):
    async def _check(
        current_user: User = Depends(require_auth),
        db: AsyncSession = Depends(get_db),
    ) -> User:
        result = await db.execute(
            select(TenantMember).where(TenantMember.user_id == current_user.id)
        )
        member = result.scalar_one_or_none()
        if member and has_permission(member.role, permission):
            return current_user
        if current_user.is_admin:
            return current_user
        raise HTTPException(status_code=403, detail=f"Missing permission: {permission}")

    return _check


async def require_store(
    current_store: Store | None = Depends(get_current_store),
) -> Store:
    """Require a store for admin routes. Raises 400 if X-Store-Slug header missing."""
    if current_store is None:
        raise HTTPException(status_code=400, detail="X-Store-Slug header is required")
    return current_store
