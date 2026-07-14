"""Admin coupon listing — standalone view of all coupon codes from promotions."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from apps.api.src.api.v1.dependencies.auth import require_auth, require_permission, require_store
from apps.api.src.api.v1.dependencies.features import require_feature
from apps.api.src.core.database import get_db
from apps.api.src.infrastructure.db.models import Promotion, Store

router = APIRouter(
    dependencies=[
        Depends(require_auth),
        Depends(require_permission("manage_promotions")),
        Depends(require_feature("coupons")),
    ]
)


@router.get("/coupons")
async def list_coupons(
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
    search: str | None = None,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    query = (
        select(Promotion)
        .where(
            Promotion.store_id == store.id,
            Promotion.coupon_code != "",
        )
        .order_by(Promotion.created_at.desc())
    )
    if search:
        query = query.where(Promotion.coupon_code.ilike(f"%{search}%"))

    count_q = select(func.count(Promotion.id)).where(
        Promotion.store_id == store.id,
        Promotion.coupon_code != "",
    )
    if search:
        count_q = count_q.where(Promotion.coupon_code.ilike(f"%{search}%"))
    total = (await db.execute(count_q)).scalar() or 0

    offset = (page - 1) * per_page
    rows = (await db.execute(query.offset(offset).limit(per_page))).scalars().all()

    return {
        "data": [
            {
                "id": str(r.id),
                "promotion_name": r.name,
                "coupon_code": r.coupon_code,
                "type": r.type,
                "discount_value": str(r.discount_value),
                "starts_at": r.starts_at.isoformat() if r.starts_at else "",
                "ends_at": r.ends_at.isoformat() if r.ends_at else "",
                "is_active": r.is_active,
                "usage_limit_total": r.usage_limit_total,
                "usage_count": getattr(r, "usage_count", 0),
            }
            for r in rows
        ],
        "meta": {"page": page, "per_page": per_page, "total": total},
    }
