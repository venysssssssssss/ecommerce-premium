from __future__ import annotations

from decimal import Decimal

import pytest

from apps.api.src.domain.promotions.engine import (
    CartContext,
    CartItemInfo,
    PromotionEngine,
    PromotionResult,
)

pytestmark = pytest.mark.asyncio


class TestPromotionEngine:
    @pytest.fixture
    def engine(self) -> PromotionEngine:
        return PromotionEngine()

    @pytest.fixture
    def empty_cart(self) -> CartContext:
        return CartContext(items=[], subtotal=Decimal("0"), total=Decimal("0"))

    @pytest.fixture
    def cart_with_items(self) -> CartContext:
        items = [
            CartItemInfo(
                variant_id="v1",
                product_id="p1",
                category_id="c1",
                brand_id="b1",
                unit_price=Decimal("100"),
                quantity=1,
                total_price=Decimal("100"),
            ),
            CartItemInfo(
                variant_id="v2",
                product_id="p2",
                category_id="c2",
                brand_id="b2",
                unit_price=Decimal("50"),
                quantity=2,
                total_price=Decimal("100"),
            ),
        ]
        return CartContext(items=items, subtotal=Decimal("200"), total=Decimal("200"))

    def test_empty_cart_discount_is_zero(self, engine, empty_cart):
        """Percentage discount on empty cart (subtotal=0) produces zero discount."""
        from unittest.mock import MagicMock

        promotion = MagicMock()
        promotion.type = "percentage_discount"
        promotion.discount_value = Decimal("10")
        discount = engine._calculate_discount(promotion, empty_cart)
        assert discount == Decimal("0")

    async def test_empty_cart_returns_none(self, engine, empty_cart):
        from unittest.mock import AsyncMock, MagicMock

        mock_db = AsyncMock()
        mock_result = MagicMock()
        mock_result.scalar_one_or_none.return_value = None
        mock_db.execute = AsyncMock(return_value=mock_result)
        result = await engine.validate_coupon("NONEXISTENT", empty_cart, db=mock_db)
        assert result is None

    def test_discount_calculation_percentage(self, engine, cart_with_items):
        """10% off 200 = 20"""
        from unittest.mock import MagicMock

        promotion = MagicMock()
        promotion.type = "percentage_discount"
        promotion.discount_value = Decimal("10")
        discount = engine._calculate_discount(promotion, cart_with_items)
        assert discount == Decimal("20")

    def test_discount_calculation_fixed(self, engine, cart_with_items):
        from unittest.mock import MagicMock

        promotion = MagicMock()
        promotion.type = "fixed_amount"
        promotion.discount_value = Decimal("30")
        discount = engine._calculate_discount(promotion, cart_with_items)
        assert discount == Decimal("30")

    def test_discount_capped_at_subtotal(self, engine, cart_with_items):
        from unittest.mock import MagicMock

        promotion = MagicMock()
        promotion.type = "fixed_amount"
        promotion.discount_value = Decimal("300")
        discount = engine._calculate_discount(promotion, cart_with_items)
        assert discount == Decimal("200")

    def test_free_shipping_no_discount(self, engine, cart_with_items):
        from unittest.mock import MagicMock

        promotion = MagicMock()
        promotion.type = "free_shipping"
        promotion.discount_value = Decimal("0")
        discount = engine._calculate_discount(promotion, cart_with_items)
        assert discount == Decimal("0")

    def test_conflict_resolution_highest_discount(self, engine):
        results = [
            PromotionResult(
                promotion_id=1,
                promotion_name="P1",
                coupon_code="A",
                discount_amount=Decimal("20"),
                applied=True,
            ),
            PromotionResult(
                promotion_id=2,
                promotion_name="P2",
                coupon_code="B",
                discount_amount=Decimal("50"),
                applied=True,
            ),
        ]
        resolved = engine.resolve_conflicts(results)
        assert len(resolved) > 0
        assert resolved[0].discount_amount == Decimal("50")

    def test_single_promotion_no_conflict(self, engine):
        results = [
            PromotionResult(
                promotion_id=1,
                promotion_name="P1",
                coupon_code="A",
                discount_amount=Decimal("30"),
                applied=True,
            ),
        ]
        resolved = engine.resolve_conflicts(results)
        assert len(resolved) == 1
        assert resolved[0].discount_amount == Decimal("30")
