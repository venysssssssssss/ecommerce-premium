"""Customer review endpoints — create and manage own product reviews."""

from __future__ import annotations

from typing import Any
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from apps.api.src.api.v1.dependencies.auth import get_current_user
from apps.api.src.core.database import get_db
from apps.api.src.infrastructure.db.models import (
    Order,
    OrderItem,
    Product,
    ProductVariant,
    Review,
    User,
)

# Order states that count as a completed purchase for review eligibility.
_PURCHASED_STATUSES = ("paid", "confirmed", "shipped", "delivered")

router = APIRouter()


class ReviewCreate(BaseModel):
    rating: int = Field(ge=1, le=5)
    title: str = ""
    comment: str = ""


class ReviewUpdate(BaseModel):
    rating: int | None = Field(None, ge=1, le=5)
    title: str | None = None
    comment: str | None = None


class ReviewOut(BaseModel):
    id: str
    product_id: str
    user_id: str
    user_name: str
    rating: int
    title: str
    comment: str
    is_approved: bool
    created_at: str

    model_config = {"from_attributes": True}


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


@router.get("/products/{product_id}/reviews")
async def list_product_reviews(
    product_id: str,
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    try:
        pid = UUID(product_id)
    except ValueError:
        raise HTTPException(status_code=422, detail="Invalid product ID") from None

    rows = (
        (
            await db.execute(
                select(Review)
                .where(Review.product_id == pid, Review.is_approved.is_(True))
                .order_by(Review.created_at.desc())
            )
        )
        .scalars()
        .all()
    )

    return {"data": [_review_to_out(r) for r in rows]}


@router.post("/products/{product_id}/reviews")
async def create_review(
    product_id: str,
    body: ReviewCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict[str, Any]:
    if current_user is None:
        raise HTTPException(status_code=401, detail="Authentication required")

    try:
        pid = UUID(product_id)
    except ValueError:
        raise HTTPException(status_code=422, detail="Invalid product ID") from None

    # Check product exists
    product = (await db.execute(select(Product).where(Product.id == pid))).scalar_one_or_none()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

    # Verified purchase: require a paid/fulfilled order with this product.
    purchased = (
        await db.execute(
            select(Order.id)
            .join(OrderItem, OrderItem.order_id == Order.id)
            .join(ProductVariant, ProductVariant.id == OrderItem.variant_id)
            .where(
                ProductVariant.product_id == pid,
                Order.customer_email == current_user.email,
                Order.status.in_(_PURCHASED_STATUSES),
            )
            .limit(1)
        )
    ).first()
    if not purchased:
        raise HTTPException(
            status_code=403, detail="Compre o produto antes de avaliá-lo."
        )

    # Check unique constraint
    existing = (
        await db.execute(
            select(Review).where(Review.product_id == pid, Review.user_id == current_user.id)
        )
    ).scalar_one_or_none()
    if existing:
        raise HTTPException(status_code=409, detail="You already reviewed this product")

    review = Review(
        id=uuid4(),
        product_id=pid,
        user_id=current_user.id,
        store_id=product.store_id,
        rating=body.rating,
        title=body.title,
        comment=body.comment,
        is_approved=False,
    )
    db.add(review)
    await db.commit()

    return {"data": _review_to_out(review)}


@router.patch("/reviews/{review_id}")
async def update_review(
    review_id: str,
    body: ReviewUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict[str, Any]:
    if current_user is None:
        raise HTTPException(status_code=401, detail="Authentication required")

    try:
        rid = UUID(review_id)
    except ValueError:
        raise HTTPException(status_code=422, detail="Invalid review ID") from None

    review = (await db.execute(select(Review).where(Review.id == rid))).scalar_one_or_none()
    if not review:
        raise HTTPException(status_code=404, detail="Review not found")
    if review.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not your review")

    if body.rating is not None:
        review.rating = body.rating
    if body.title is not None:
        review.title = body.title
    if body.comment is not None:
        review.comment = body.comment

    await db.commit()
    return {"data": _review_to_out(review)}


@router.delete("/reviews/{review_id}")
async def delete_review(
    review_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict[str, Any]:
    if current_user is None:
        raise HTTPException(status_code=401, detail="Authentication required")

    try:
        rid = UUID(review_id)
    except ValueError:
        raise HTTPException(status_code=422, detail="Invalid review ID") from None

    review = (await db.execute(select(Review).where(Review.id == rid))).scalar_one_or_none()
    if not review:
        raise HTTPException(status_code=404, detail="Review not found")
    if review.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not your review")

    await db.delete(review)
    await db.commit()
    return {"data": {"id": review_id, "deleted": True}}
