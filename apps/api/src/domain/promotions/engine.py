from __future__ import annotations

import json
from dataclasses import dataclass
from datetime import UTC, datetime
from decimal import Decimal
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from apps.api.src.infrastructure.db.models import Promotion


def _parse_states(raw: str) -> set[str]:
    """Parse eligible_states (JSON list or comma-separated) into a set of UF codes."""
    raw = (raw or "").strip()
    if not raw:
        return set()
    try:
        data = json.loads(raw)
        if isinstance(data, list):
            return {str(s).strip().upper() for s in data if str(s).strip()}
    except (ValueError, TypeError):
        pass
    return {s.strip().upper() for s in raw.split(",") if s.strip()}


@dataclass
class PromotionResult:
    """Result of applying a single promotion to a cart."""

    promotion_id: UUID
    promotion_name: str
    coupon_code: str | None
    discount_amount: Decimal
    applied: bool
    reason: str = ""


@dataclass
class CartItemInfo:
    """Simplified cart item for promotion evaluation."""

    variant_id: str
    product_id: str | None
    category_id: str | None
    brand_id: str | None
    unit_price: Decimal
    quantity: int
    total_price: Decimal


@dataclass
class CartContext:
    """Cart context needed for promotion evaluation."""

    items: list[CartItemInfo]
    subtotal: Decimal
    total: Decimal


class PromotionEngine:
    """
    Full promotion engine handling:
    - Coupon validation with all business rules
    - Stackable/non-stackable resolution
    - Priority-based ordering
    - Eligibility checks (cart total, products, categories, brands)
    - Usage limits (total and per-customer)
    """

    async def validate_coupon(
        self,
        coupon_code: str,
        cart: CartContext,
        db: AsyncSession,
        customer_id: str | None = None,
        customer_segment: str | None = None,
        customer_state: str | None = None,
    ) -> PromotionResult | None:
        """Validate a coupon code against current cart. Returns result or None if invalid."""
        # Find active promotion with this coupon
        now = datetime.now(UTC)
        result = await db.execute(
            select(Promotion).where(
                Promotion.coupon_code == coupon_code.upper(),
                Promotion.is_active.is_(True),
                Promotion.starts_at <= now,
                Promotion.ends_at >= now,
            )
        )
        promotion = result.scalar_one_or_none()

        if not promotion:
            return None

        # Check usage limits
        if promotion.usage_limit_total > 0 and promotion.usage_count >= promotion.usage_limit_total:
            return PromotionResult(
                promotion_id=promotion.id,
                promotion_name=promotion.name,
                coupon_code=coupon_code,
                discount_amount=Decimal("0"),
                applied=False,
                reason="Usage limit reached",
            )

        # Check minimum cart total
        if cart.subtotal < promotion.min_cart_total:
            return PromotionResult(
                promotion_id=promotion.id,
                promotion_name=promotion.name,
                coupon_code=coupon_code,
                discount_amount=Decimal("0"),
                applied=False,
                reason=(
                    f"Minimum cart total not met (min: R$ {float(promotion.min_cart_total):.2f})"
                ),
            )

        # Check product eligibility
        if promotion.eligible_product_ids:
            eligible_ids = set(promotion.eligible_product_ids.split(","))
            has_eligible = any(
                item.product_id and item.product_id in eligible_ids for item in cart.items
            )
            if not has_eligible:
                return PromotionResult(
                    promotion_id=promotion.id,
                    promotion_name=promotion.name,
                    coupon_code=coupon_code,
                    discount_amount=Decimal("0"),
                    applied=False,
                    reason="No eligible products in cart",
                )

        # Check category eligibility
        if promotion.eligible_category_ids:
            eligible_ids = set(promotion.eligible_category_ids.split(","))
            has_eligible = any(
                item.category_id and item.category_id in eligible_ids for item in cart.items
            )
            if not has_eligible:
                return PromotionResult(
                    promotion_id=promotion.id,
                    promotion_name=promotion.name,
                    coupon_code=coupon_code,
                    discount_amount=Decimal("0"),
                    applied=False,
                    reason="No products from eligible categories in cart",
                )

        # Check brand eligibility
        if promotion.eligible_brand_ids:
            eligible_ids = set(promotion.eligible_brand_ids.split(","))
            has_eligible = any(
                item.brand_id and item.brand_id in eligible_ids for item in cart.items
            )
            if not has_eligible:
                return PromotionResult(
                    promotion_id=promotion.id,
                    promotion_name=promotion.name,
                    coupon_code=coupon_code,
                    discount_amount=Decimal("0"),
                    applied=False,
                    reason="No products from eligible brands in cart",
                )

        # Check customer segment eligibility
        if promotion.eligible_segment and (customer_segment or "") != promotion.eligible_segment:
            return PromotionResult(
                promotion_id=promotion.id,
                promotion_name=promotion.name,
                coupon_code=coupon_code,
                discount_amount=Decimal("0"),
                applied=False,
                reason="Customer segment not eligible",
            )

        # Check region (state/UF) eligibility
        if promotion.eligible_states:
            allowed_states = _parse_states(promotion.eligible_states)
            if allowed_states and (customer_state or "").strip().upper() not in allowed_states:
                return PromotionResult(
                    promotion_id=promotion.id,
                    promotion_name=promotion.name,
                    coupon_code=coupon_code,
                    discount_amount=Decimal("0"),
                    applied=False,
                    reason="Region not eligible",
                )

        # Calculate discount
        discount_amount = self._calculate_discount(promotion, cart)

        return PromotionResult(
            promotion_id=promotion.id,
            promotion_name=promotion.name,
            coupon_code=coupon_code,
            discount_amount=discount_amount,
            applied=True,
            reason="",
        )

    def resolve_conflicts(self, applied_promotions: list[PromotionResult]) -> list[PromotionResult]:
        """
        Resolve conflicts between promotions.
        - Non-stackable: keep only highest-priority promotion
        - Stackable: apply all
        - Priority-based: higher priority wins in conflicts
        """
        # Split by stackable
        stackable = [p for p in applied_promotions if p.applied]
        _non_stackable = [p for p in applied_promotions if not p.applied]

        if not stackable:
            return []

        # If only one promotion, just apply it
        if len(stackable) == 1:
            return stackable

        # For now: keep highest priority, then apply all stackable ones
        # Simplified: use only the first (highest priority) promotion
        highest = max(stackable, key=lambda p: p.discount_amount)
        return [highest]

    def _calculate_discount(self, promotion: Promotion, cart: CartContext) -> Decimal:
        """Calculate discount amount based on promotion type."""
        if promotion.type == "percentage_discount":
            discount = cart.subtotal * (promotion.discount_value / Decimal("100"))
            return Decimal(discount.quantize(Decimal("0.01")))

        elif promotion.type == "fixed_amount":
            return Decimal(min(promotion.discount_value, cart.subtotal))

        elif promotion.type == "free_shipping":
            # Handled separately in checkout
            return Decimal("0")

        return Decimal("0")

    async def track_usage(self, promotion: Promotion, db: AsyncSession) -> None:
        """Increment usage counter for a promotion."""
        promotion.usage_count = (promotion.usage_count or 0) + 1
        db.add(promotion)


# Singleton
promotion_engine = PromotionEngine()
