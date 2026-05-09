from __future__ import annotations

from dataclasses import dataclass, field
from datetime import UTC, datetime
from decimal import Decimal
from enum import StrEnum
from uuid import UUID, uuid4


class PromotionType(StrEnum):
    PERCENTAGE_DISCOUNT = "percentage_discount"
    FIXED_DISCOUNT = "fixed_discount"
    FREE_SHIPPING = "free_shipping"
    BUY_X_GET_Y = "buy_x_get_y"


@dataclass
class Promotion:
    id: UUID = field(default_factory=uuid4)
    store_id: UUID | None = None
    name: str = ""
    description: str = ""
    type: PromotionType = PromotionType.PERCENTAGE_DISCOUNT
    discount_value: Decimal = Decimal("0")
    starts_at: datetime = field(default_factory=lambda: datetime.now(UTC))
    ends_at: datetime = field(
        default_factory=lambda: datetime.now(UTC).replace(year=datetime.now(UTC).year + 1)
    )
    is_active: bool = True
    priority: int = 0
    stackable: bool = False
    usage_limit_total: int = 0
    usage_limit_per_customer: int = 0
    min_cart_total: Decimal = Decimal("0")
    eligible_product_ids: list[str] = field(default_factory=list)
    eligible_category_ids: list[str] = field(default_factory=list)
    eligible_brand_ids: list[str] = field(default_factory=list)
    coupon_code: str = ""
    usage_count: int = 0
    created_by: UUID | None = None
    created_at: datetime = field(default_factory=lambda: datetime.now(UTC))
    updated_at: datetime = field(default_factory=lambda: datetime.now(UTC))

    @property
    def is_expired(self) -> bool:
        return datetime.now(UTC) > self.ends_at

    @property
    def is_valid(self) -> bool:
        if not self.is_active:
            return False
        if self.is_expired:
            return False
        if self.starts_at > datetime.now(UTC):
            return False
        if self.usage_limit_total > 0 and self.usage_count >= self.usage_limit_total:
            return False
        return True


@dataclass
class Coupon:
    id: UUID = field(default_factory=uuid4)
    code: str = ""
    promotion_id: UUID | None = None
    redemption_count: int = 0
    max_redemptions: int = 100
    created_at: datetime = field(default_factory=lambda: datetime.now(UTC))

    @property
    def is_valid(self) -> bool:
        return self.redemption_count < self.max_redemptions
