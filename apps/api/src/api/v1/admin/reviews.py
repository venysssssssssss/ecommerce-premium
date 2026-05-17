"""Admin review management — list, approve, reject, delete product reviews."""

from __future__ import annotations

from typing import Any
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import joinedload

from apps.api.src.api.v1.dependencies.auth import require_auth, require_permission, require_store
from apps.api.src.core.database import get_db
from apps.api.src.infrastructure.db.models import Review, Store

router = APIRouter(
    dependencies=[Depends(require_auth), Depends(require_permission("manage_reviews"))]
)


def _review_to_out(review: Review) -> dict[str, Any]:
    return {
        "id": str(review.id),
        "product_id": str(review.product_id),
        "user_id": str(review.user_id),
        "user_name": review.user.name if review.user else "",
        "rating": review.rating,
        "title": review.title,
        "comment": review.comment,
        "is_approved": review.is_approved,
        "created_at": review.created_at.isoformat() if review.created_at else "",
    }


@router.get("")
async def list_reviews(
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
    is_approved: bool | None = None,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    query = (
        select(Review)
        .options(joinedload(Review.user), joinedload(Review.product))
        .where(Review.store_id == store.id)
        .order_by(Review.created_at.desc())
    )
    if is_approved is not None:
        query = query.where(Review.is_approved == is_approved)

    count_q = select(func.count(Review.id)).where(Review.store_id == store.id)
    if is_approved is not None:
        count_q = count_q.where(Review.is_approved == is_approved)
    total = (await db.execute(count_q)).scalar() or 0

    offset = (page - 1) * per_page
    rows = (await db.execute(query.offset(offset).limit(per_page))).scalars().all()

    return {
        "data": [_review_to_out(r) for r in rows],
        "meta": {"page": page, "per_page": per_page, "total": total},
    }


class ApproveBody(BaseModel):
    is_approved: bool


@router.patch("/{review_id}")
async def update_review_status(
    review_id: str,
    body: ApproveBody,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    try:
        rid = UUID(review_id)
    except ValueError:
        raise HTTPException(status_code=422, detail="Invalid review ID") from None

    review = (
        await db.execute(select(Review).where(Review.id == rid, Review.store_id == store.id))
    ).scalar_one_or_none()
    if not review:
        raise HTTPException(status_code=404, detail="Review not found")

    review.is_approved = body.is_approved
    await db.commit()
    return {"data": _review_to_out(review)}


@router.delete("/{review_id}")
async def delete_review(
    review_id: str,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    try:
        rid = UUID(review_id)
    except ValueError:
        raise HTTPException(status_code=422, detail="Invalid review ID") from None

    review = (
        await db.execute(select(Review).where(Review.id == rid, Review.store_id == store.id))
    ).scalar_one_or_none()
    if not review:
        raise HTTPException(status_code=404, detail="Review not found")

    await db.delete(review)
    await db.commit()
    return {"data": {"id": review_id, "deleted": True}}
