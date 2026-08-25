"""Sprint 06: reviews require verified purchase; appear on PDP only after approval."""

from __future__ import annotations

from uuid import uuid4

import pytest
from fastapi import HTTPException
from sqlalchemy import select

from apps.api.src.api.v1.customer.reviews import (
    ReviewCreate,
    create_review,
    list_product_reviews,
)
from apps.api.src.infrastructure.db.models import (
    Order,
    OrderItem,
    Product,
    ProductVariant,
    Review,
    Store,
    User,
)


@pytest.mark.asyncio
async def test_review_requires_purchase_then_approval(db_session, test_store):
    store = (await db_session.execute(select(Store).where(Store.slug == test_store))).scalar_one()

    product = Product(id=uuid4(), store_id=store.id, name="P", slug=f"p-{uuid4().hex[:8]}")
    db_session.add(product)
    variant = ProductVariant(
        id=uuid4(),
        store_id=store.id,
        product_id=product.id,
        sku=f"SKU-{uuid4().hex[:6]}",
        name="P",
        price=50,
    )
    db_session.add(variant)
    user = User(
        id=uuid4(),
        name="Buyer",
        email=f"buyer-{uuid4().hex}@x.com",
        hashed_password="x",
        role="customer",
        is_active=True,
    )
    db_session.add(user)
    await db_session.commit()

    # No purchase -> blocked.
    with pytest.raises(HTTPException) as exc:
        await create_review(
            str(product.id), ReviewCreate(rating=5, comment="bom"), db=db_session, current_user=user
        )
    assert exc.value.status_code == 403

    # Paid order with the product -> allowed, but unapproved (not on PDP yet).
    order = Order(
        id=uuid4(),
        store_id=store.id,
        order_number=f"O{uuid4().hex[:6].upper()}",
        customer_name="Buyer",
        customer_email=user.email,
        customer_phone="",
        status="paid",
        subtotal=50,
        total=50,
    )
    db_session.add(order)
    db_session.add(
        OrderItem(
            id=uuid4(),
            order_id=order.id,
            variant_id=variant.id,
            product_name="P",
            sku=variant.sku,
            quantity=1,
            unit_price=50,
            total_price=50,
        )
    )
    await db_session.commit()

    created = await create_review(
        str(product.id), ReviewCreate(rating=5, comment="bom"), db=db_session, current_user=user
    )
    assert created["data"]["is_approved"] is False

    pdp = await list_product_reviews(str(product.id), db=db_session)
    assert pdp["data"] == []

    # Moderator approves -> now visible on PDP.
    review = (
        await db_session.execute(select(Review).where(Review.product_id == product.id))
    ).scalar_one()
    review.is_approved = True
    await db_session.commit()

    pdp2 = await list_product_reviews(str(product.id), db=db_session)
    assert len(pdp2["data"]) == 1
