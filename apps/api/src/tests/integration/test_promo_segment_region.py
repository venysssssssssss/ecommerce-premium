"""Sprint 04: promotion eligibility by customer segment + region (UF)."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from decimal import Decimal
from uuid import uuid4

import pytest
from sqlalchemy import select

from apps.api.src.domain.promotions.engine import CartContext, CartItemInfo, PromotionEngine
from apps.api.src.infrastructure.db.models import Promotion, Store


def _cart() -> CartContext:
    item = CartItemInfo(
        variant_id="v",
        product_id=None,
        category_id=None,
        brand_id=None,
        unit_price=Decimal("100"),
        quantity=1,
        total_price=Decimal("100"),
    )
    return CartContext(items=[item], subtotal=Decimal("100"), total=Decimal("100"))


@pytest.mark.asyncio
async def test_promo_segment_and_region(db_session, test_store):
    store = (
        await db_session.execute(select(Store).where(Store.slug == test_store))
    ).scalar_one()
    now = datetime.now(UTC)
    db_session.add(
        Promotion(
            id=uuid4(),
            store_id=store.id,
            name="VIP-SP",
            type="percentage_discount",
            discount_value=Decimal("10"),
            coupon_code="VIPSP",
            starts_at=now - timedelta(days=1),
            ends_at=now + timedelta(days=1),
            is_active=True,
            eligible_segment="vip",
            eligible_states='["SP","RJ"]',
        )
    )
    await db_session.commit()

    eng = PromotionEngine()

    r = await eng.validate_coupon(
        "VIPSP", _cart(), db_session, customer_segment="new", customer_state="SP"
    )
    assert r is not None and r.applied is False and "segment" in r.reason.lower()

    r = await eng.validate_coupon(
        "VIPSP", _cart(), db_session, customer_segment="vip", customer_state="MG"
    )
    assert r.applied is False and "region" in r.reason.lower()

    r = await eng.validate_coupon(
        "VIPSP", _cart(), db_session, customer_segment="vip", customer_state="SP"
    )
    assert r.applied is True and r.discount_amount == Decimal("10.00")
