from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import joinedload

from apps.api.src.api.v1.dependencies.auth import require_auth, require_permission, require_store
from apps.api.src.core.database import get_db
from apps.api.src.infrastructure.db.models import AuditLog, Store, User

router = APIRouter(dependencies=[Depends(require_auth)])


@router.get("", dependencies=[Depends(require_permission("view_audit_logs"))])
async def list_audit_logs(
    page: int = Query(1, ge=1),
    per_page: int = Query(50, ge=1, le=200),
    action: str | None = Query(None),
    entity_type: str | None = Query(None),
    user_search: str | None = Query(None, alias="user_name"),
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    query = (
        select(AuditLog)
        .options(joinedload(AuditLog.user))
        .where(AuditLog.store_id == store.id)
        .order_by(AuditLog.created_at.desc())
    )

    if action:
        query = query.where(AuditLog.action == action)
    if entity_type:
        query = query.where(AuditLog.entity_type == entity_type)
    if user_search:
        query = query.join(AuditLog.user).where(User.name.ilike(f"%{user_search}%"))

    count_query = select(func.count()).select_from(AuditLog).where(AuditLog.store_id == store.id)
    if action:
        count_query = count_query.where(AuditLog.action == action)
    if entity_type:
        count_query = count_query.where(AuditLog.entity_type == entity_type)
    if user_search:
        count_query = count_query.join(AuditLog.user).where(User.name.ilike(f"%{user_search}%"))

    total = (await db.execute(count_query)).scalar() or 0
    offset = (page - 1) * per_page
    result = await db.execute(query.offset(offset).limit(per_page))
    logs = result.unique().scalars().all()

    return {
        "data": [
            {
                "id": str(log.id),
                "user_name": log.user.name if log.user else "System",
                "user_email": log.user.email if log.user else "",
                "action": log.action,
                "entity_type": log.entity_type,
                "entity_id": log.entity_id,
                "details": log.changes or None,
                "ip_address": log.ip_address,
                "created_at": log.created_at.isoformat() if log.created_at else "",
            }
            for log in logs
        ],
        "meta": {"page": page, "per_page": per_page, "total": total},
    }
