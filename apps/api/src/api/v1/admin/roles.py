"""Dynamic RBAC: read effective role/permission matrix and toggle overrides."""

from __future__ import annotations

import json
from typing import Any
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from apps.api.src.api.v1.dependencies.auth import require_auth, require_permission, require_store
from apps.api.src.core.database import get_db
from apps.api.src.core.security import (
    ALL_PERMISSIONS,
    ROLES,
    default_permissions_for_role,
    get_effective_permissions,
    normalize_permission,
)
from apps.api.src.infrastructure.db.models import AuditLog, RolePermission, Store, User

router = APIRouter(dependencies=[Depends(require_permission("manage_users"))])

EDITABLE_ROLES = ["admin", "manager", "editor", "support", "viewer"]
PROTECTED_ROLES = {"owner"}


class TogglePermissionBody(BaseModel):
    permission: str
    granted: bool


def _serialize_matrix(
    role: str,
    effective: set[str],
    overrides: dict[str, bool],
) -> dict[str, Any]:
    defaults = default_permissions_for_role(role)
    perms: list[dict[str, Any]] = []
    for perm in sorted(ALL_PERMISSIONS):
        is_default = perm in defaults
        is_effective = perm in effective
        has_override = perm in overrides
        perms.append(
            {
                "permission": perm,
                "default": is_default,
                "granted": is_effective,
                "override": has_override,
            }
        )
    return {
        "role": role,
        "editable": role not in PROTECTED_ROLES,
        "permissions": perms,
    }


@router.get("/roles")
async def list_roles(
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    """Return effective permission matrix for all known roles."""
    rows = (
        (
            await db.execute(
                select(RolePermission).where(RolePermission.tenant_id == store.tenant_id)
            )
        )
        .scalars()
        .all()
    )
    overrides_by_role: dict[str, dict[str, bool]] = {}
    for row in rows:
        overrides_by_role.setdefault(row.role, {})[normalize_permission(row.permission)] = (
            row.granted
        )

    data: list[dict[str, Any]] = []
    for role in ["owner", *EDITABLE_ROLES]:
        if role not in ROLES:
            continue
        effective = await get_effective_permissions(db, store.tenant_id, role)
        data.append(_serialize_matrix(role, effective, overrides_by_role.get(role, {})))

    return {
        "data": data,
        "meta": {
            "all_permissions": sorted(ALL_PERMISSIONS),
            "editable_roles": EDITABLE_ROLES,
            "protected_roles": sorted(PROTECTED_ROLES),
        },
    }


@router.patch("/roles/{role}/permissions")
async def upsert_permission_override(
    role: str,
    body: TogglePermissionBody,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
    current_user: User = Depends(require_auth),
) -> dict[str, Any]:
    if role in PROTECTED_ROLES:
        raise HTTPException(status_code=400, detail=f"Role '{role}' cannot be modified")
    if role not in ROLES:
        raise HTTPException(status_code=404, detail="Unknown role")
    perm = normalize_permission(body.permission)
    if perm not in ALL_PERMISSIONS:
        raise HTTPException(status_code=400, detail="Unknown permission")

    existing = (
        await db.execute(
            select(RolePermission).where(
                RolePermission.tenant_id == store.tenant_id,
                RolePermission.role == role,
                RolePermission.permission == perm,
            )
        )
    ).scalar_one_or_none()

    previous = existing.granted if existing else None
    if existing:
        existing.granted = body.granted
    else:
        db.add(
            RolePermission(
                id=uuid4(),
                tenant_id=store.tenant_id,
                role=role,
                permission=perm,
                granted=body.granted,
            )
        )

    db.add(
        AuditLog(
            id=uuid4(),
            store_id=store.id,
            user_id=current_user.id,
            action="role_permission.upsert",
            entity_type="role_permission",
            entity_id=f"{role}:{perm}",
            changes=json.dumps({"granted": body.granted, "previous": previous}),
        )
    )
    await db.commit()
    return {"data": {"role": role, "permission": perm, "granted": body.granted}}


@router.delete("/roles/{role}/permissions/{permission}")
async def delete_permission_override(
    role: str,
    permission: str,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
    current_user: User = Depends(require_auth),
) -> dict[str, Any]:
    if role in PROTECTED_ROLES:
        raise HTTPException(status_code=400, detail=f"Role '{role}' cannot be modified")
    if role not in ROLES:
        raise HTTPException(status_code=404, detail="Unknown role")
    perm = normalize_permission(permission)

    existing = (
        await db.execute(
            select(RolePermission).where(
                RolePermission.tenant_id == store.tenant_id,
                RolePermission.role == role,
                RolePermission.permission == perm,
            )
        )
    ).scalar_one_or_none()
    if not existing:
        return {"data": {"role": role, "permission": perm, "reverted": True}}

    await db.delete(existing)
    db.add(
        AuditLog(
            id=uuid4(),
            store_id=store.id,
            user_id=current_user.id,
            action="role_permission.delete",
            entity_type="role_permission",
            entity_id=f"{role}:{perm}",
            changes=json.dumps({"reverted_to_default": True}),
        )
    )
    await db.commit()
    return {"data": {"role": role, "permission": perm, "reverted": True}}


@router.delete("/roles/{role}/permissions")
async def reset_role(
    role: str,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
    current_user: User = Depends(require_auth),
) -> dict[str, Any]:
    if role in PROTECTED_ROLES:
        raise HTTPException(status_code=400, detail=f"Role '{role}' cannot be modified")
    if role not in ROLES:
        raise HTTPException(status_code=404, detail="Unknown role")

    rows = (
        (
            await db.execute(
                select(RolePermission).where(
                    RolePermission.tenant_id == store.tenant_id,
                    RolePermission.role == role,
                )
            )
        )
        .scalars()
        .all()
    )
    for row in rows:
        await db.delete(row)
    db.add(
        AuditLog(
            id=uuid4(),
            store_id=store.id,
            user_id=current_user.id,
            action="role_permission.reset",
            entity_type="role",
            entity_id=role,
            changes=json.dumps({"removed_overrides": len(rows)}),
        )
    )
    await db.commit()
    return {"data": {"role": role, "removed_overrides": len(rows)}}
