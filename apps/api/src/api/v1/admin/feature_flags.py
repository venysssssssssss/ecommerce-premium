"""Feature flags admin API — per-tenant feature flag management."""

from __future__ import annotations

import json
from typing import Any

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from apps.api.src.api.v1.dependencies.auth import require_auth, require_permission, require_store
from apps.api.src.core.database import get_db
from apps.api.src.infrastructure.db.models import AuditLog, FeatureFlag, Store, User

router = APIRouter(
    dependencies=[Depends(require_auth), Depends(require_permission("manage_settings"))]
)


class FeatureFlagUpsert(BaseModel):
    enabled: bool = True
    rules: dict[str, Any] = Field(default_factory=dict)


@router.get("/feature-flags")
async def list_feature_flags(
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    """List all feature flags for current tenant."""
    result = await db.execute(
        select(FeatureFlag)
        .where(FeatureFlag.tenant_id == store.tenant_id)
        .order_by(FeatureFlag.flag_key)
    )
    flags = result.scalars().all()
    return {
        "data": [
            {
                "id": str(f.id),
                "flag_key": f.flag_key,
                "enabled": f.enabled,
                "rules": json.loads(f.rules) if f.rules else {},
                "created_at": f.created_at.isoformat() if f.created_at else "",
            }
            for f in flags
        ]
    }


@router.put("/feature-flags/{key}")
async def upsert_feature_flag(
    key: str,
    body: FeatureFlagUpsert,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
    current_user: User = Depends(require_auth),
) -> dict[str, Any]:
    """Create or update a feature flag for current tenant."""
    from uuid import uuid4

    existing = (
        await db.execute(
            select(FeatureFlag).where(
                FeatureFlag.tenant_id == store.tenant_id,
                FeatureFlag.flag_key == key,
            )
        )
    ).scalar_one_or_none()

    rules_json = json.dumps(body.rules, ensure_ascii=False)

    if existing:
        old_enabled = existing.enabled
        existing.enabled = body.enabled
        existing.rules = rules_json
        action = "feature_flag.updated"
        flag = existing
    else:
        flag = FeatureFlag(
            id=uuid4(),
            tenant_id=store.tenant_id,
            flag_key=key,
            enabled=body.enabled,
            rules=rules_json,
        )
        db.add(flag)
        action = "feature_flag.created"

    db.add(AuditLog(
        id=uuid4(),
        store_id=store.id,
        user_id=current_user.id,
        action=action,
        entity_type="feature_flag",
        entity_id=key,
        changes=json.dumps({"enabled": body.enabled, "rules": body.rules}),
    ))
    await db.commit()

    return {
        "data": {
            "id": str(flag.id),
            "flag_key": flag.flag_key,
            "enabled": flag.enabled,
            "rules": body.rules,
        }
    }


@router.delete("/feature-flags/{key}")
async def delete_feature_flag(
    key: str,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
    current_user: User = Depends(require_auth),
) -> dict[str, Any]:
    """Remove a feature flag override (revert to plan default)."""
    from uuid import uuid4

    flag = (
        await db.execute(
            select(FeatureFlag).where(
                FeatureFlag.tenant_id == store.tenant_id,
                FeatureFlag.flag_key == key,
            )
        )
    ).scalar_one_or_none()

    if not flag:
        raise HTTPException(status_code=404, detail="Feature flag not found")

    db.add(AuditLog(
        id=uuid4(),
        store_id=store.id,
        user_id=current_user.id,
        action="feature_flag.deleted",
        entity_type="feature_flag",
        entity_id=key,
        changes="{}",
    ))
    await db.delete(flag)
    await db.commit()
    return {"data": {"flag_key": key, "deleted": True}}
