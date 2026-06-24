from __future__ import annotations

import json
from collections.abc import Callable
from typing import Any, cast

from fastapi import Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import joinedload

from apps.api.src.api.v1.dependencies.auth import require_store
from apps.api.src.core.database import get_db
from apps.api.src.infrastructure.db.models import Store, Subscription


def _is_enabled(value: Any) -> bool:
    if value is True:
        return True
    if isinstance(value, (int, float)):
        return value != 0
    if isinstance(value, str):
        return bool(value) and value.lower() != "false"
    return False


async def get_plan_features(db: AsyncSession, tenant_id) -> dict[str, Any]:
    subscription = (
        await db.execute(
            select(Subscription)
            .options(joinedload(Subscription.plan))
            .where(
                Subscription.tenant_id == tenant_id,
                Subscription.status.in_(["active", "trialing"]),
            )
            .order_by(Subscription.created_at.desc())
            .limit(1)
        )
    ).scalar_one_or_none()

    if not subscription or not subscription.plan or not subscription.plan.features:
        return {}

    try:
        return cast("dict[str, Any]", json.loads(subscription.plan.features))
    except json.JSONDecodeError:
        return {}


def require_feature(flag: str) -> Callable[..., Any]:
    async def dependency(
        db: AsyncSession = Depends(get_db),
        store: Store = Depends(require_store),
    ) -> None:
        features = await get_plan_features(db, store.tenant_id)
        if _is_enabled(features.get(flag)):
            return
        raise HTTPException(
            status_code=402,
            detail={
                "code": "UPGRADE_REQUIRED",
                "feature": flag,
                "message": "Recurso indisponível no plano atual. Faça upgrade.",
            },
        )

    return dependency
