from __future__ import annotations

from decimal import Decimal
from typing import Any
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from apps.api.src.api.v1.dependencies.auth import require_auth, require_permission, require_store
from apps.api.src.api.v1.dependencies.features import require_feature
from apps.api.src.core.database import get_db
from apps.api.src.infrastructure.db.models import Promotion, Store

router = APIRouter(dependencies=[Depends(require_auth), Depends(require_feature("coupons"))])


class PromotionCreate(BaseModel):
    name: str
    description: str = ""
    type: str = "percentage_discount"
    discount_value: float = 0
    coupon_code: str = ""
    starts_at: str = ""
    ends_at: str = ""
    is_active: bool = True
    priority: int = 0
    stackable: bool = False
    usage_limit_total: int = 0
    usage_limit_per_customer: int = 0
    min_cart_total: float = 0
    eligible_category_ids: str = ""
    eligible_product_ids: str = ""
    eligible_brand_ids: str = ""
    eligible_segment: str = ""  # customer segment key (e.g. vip, new, recurring)
    eligible_states: str = ""  # comma/JSON list of UF codes (region targeting)


class PromotionUpdate(BaseModel):
    name: str | None = None
    description: str | None = None
    is_active: bool | None = None
    discount_value: float | None = None
    ends_at: str | None = None
    eligible_category_ids: str | None = None
    eligible_product_ids: str | None = None
    eligible_brand_ids: str | None = None
    eligible_segment: str | None = None
    eligible_states: str | None = None


@router.get("", dependencies=[Depends(require_permission("manage_promotions"))])
async def list_promotions(
    page: int = 1,
    per_page: int = 20,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    total = (
        await db.execute(
            select(func.count()).select_from(Promotion).where(Promotion.store_id == store.id)
        )
    ).scalar() or 0
    offset = (page - 1) * per_page
    result = await db.execute(
        select(Promotion)
        .where(Promotion.store_id == store.id)
        .order_by(Promotion.created_at.desc())
        .offset(offset)
        .limit(per_page)
    )
    promotions = result.scalars().all()

    return {
        "data": [
            {
                "id": str(p.id),
                "name": p.name,
                "description": p.description,
                "type": p.type,
                "discount_value": float(p.discount_value),
                "coupon_code": p.coupon_code or None,
                "is_active": p.is_active,
                "starts_at": p.starts_at.isoformat(),
                "ends_at": p.ends_at.isoformat(),
                "usage_count": p.usage_count,
                "usage_limit_total": p.usage_limit_total,
                "min_cart_total": float(p.min_cart_total),
                "created_at": p.created_at.isoformat(),
            }
            for p in promotions
        ],
        "meta": {"page": page, "per_page": per_page, "total": total},
    }


@router.post("", dependencies=[Depends(require_permission("manage_promotions"))])
async def create_promotion(
    body: PromotionCreate,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    from datetime import UTC, datetime

    starts = datetime.fromisoformat(body.starts_at) if body.starts_at else datetime.now(UTC)
    ends = datetime.fromisoformat(body.ends_at) if body.ends_at else datetime.now(UTC)

    if ends <= starts:
        raise HTTPException(status_code=422, detail="ends_at must be after starts_at")

    promo = Promotion(
        id=uuid4(),
        store_id=store.id,
        name=body.name,
        description=body.description,
        type=body.type,
        discount_value=Decimal(str(body.discount_value)),
        coupon_code=body.coupon_code,
        starts_at=starts,
        ends_at=ends,
        is_active=body.is_active,
        priority=body.priority,
        stackable=body.stackable,
        usage_limit_total=body.usage_limit_total,
        usage_limit_per_customer=body.usage_limit_per_customer,
        min_cart_total=Decimal(str(body.min_cart_total)),
        eligible_category_ids=body.eligible_category_ids,
        eligible_product_ids=body.eligible_product_ids,
        eligible_brand_ids=body.eligible_brand_ids,
        eligible_segment=body.eligible_segment,
        eligible_states=body.eligible_states,
    )
    db.add(promo)
    await db.commit()
    return {"data": {"id": str(promo.id), "coupon_code": body.coupon_code or None}}


@router.patch("/{promotion_id}", dependencies=[Depends(require_permission("manage_promotions"))])
async def update_promotion(
    promotion_id: str,
    body: PromotionUpdate,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    result = await db.execute(
        select(Promotion).where(Promotion.id == UUID(promotion_id), Promotion.store_id == store.id)
    )
    promo = result.scalar_one_or_none()
    if not promo:
        raise HTTPException(status_code=404, detail="Promotion not found")

    if body.discount_value is not None:
        promo.discount_value = Decimal(str(body.discount_value))
    if body.name is not None:
        promo.name = body.name
    if body.description is not None:
        promo.description = body.description
    if body.is_active is not None:
        promo.is_active = body.is_active
    if body.ends_at:
        from datetime import UTC, datetime

        new_ends = datetime.fromisoformat(body.ends_at).replace(tzinfo=UTC)
        if new_ends <= promo.starts_at.replace(tzinfo=UTC):
            raise HTTPException(status_code=422, detail="ends_at must be after starts_at")
        promo.ends_at = new_ends

    if body.eligible_category_ids is not None:
        promo.eligible_category_ids = body.eligible_category_ids
    if body.eligible_product_ids is not None:
        promo.eligible_product_ids = body.eligible_product_ids
    if body.eligible_brand_ids is not None:
        promo.eligible_brand_ids = body.eligible_brand_ids
    if body.eligible_segment is not None:
        promo.eligible_segment = body.eligible_segment
    if body.eligible_states is not None:
        promo.eligible_states = body.eligible_states

    await db.commit()
    return {"data": {"id": str(promo.id), "updated": True}}


@router.delete("/{promotion_id}", dependencies=[Depends(require_permission("manage_promotions"))])
async def delete_promotion(
    promotion_id: str,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    result = await db.execute(
        select(Promotion).where(Promotion.id == UUID(promotion_id), Promotion.store_id == store.id)
    )
    promo = result.scalar_one_or_none()
    if not promo:
        raise HTTPException(status_code=404, detail="Promotion not found")
    await db.delete(promo)
    await db.commit()
    return {"data": {"id": promotion_id, "deleted": True}}
