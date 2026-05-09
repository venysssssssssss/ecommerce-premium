from __future__ import annotations

from dataclasses import dataclass, field
from datetime import UTC, datetime
from decimal import Decimal
from uuid import UUID, uuid4


@dataclass
class CartItem:
    id: UUID = field(default_factory=uuid4)
    cart_id: UUID | None = None
    variant_id: UUID | None = None
    product_id: UUID | None = None
    product_name: str = ""
    variant_name: str = ""
    sku: str = ""
    quantity: int = 1
    unit_price: Decimal = Decimal("0")
    total_price: Decimal = Decimal("0")
    image_url: str = ""
    created_at: datetime = field(default_factory=lambda: datetime.now(UTC))


@dataclass
class Cart:
    id: UUID = field(default_factory=uuid4)
    customer_id: UUID | None = None
    session_id: str = ""
    subtotal: Decimal = Decimal("0")
    discount: Decimal = Decimal("0")
    shipping_cost: Decimal = Decimal("0")
    total: Decimal = Decimal("0")
    coupon_code: str = ""
    items: list[CartItem] = field(default_factory=list)
    created_at: datetime = field(default_factory=lambda: datetime.now(UTC))
    updated_at: datetime = field(default_factory=lambda: datetime.now(UTC))
    expires_at: datetime = field(
        default_factory=lambda: datetime.now(UTC).replace(day=datetime.now(UTC).day + 7)
    )

    def recalculate(self) -> None:
        self.subtotal = sum(
            (item.total_price for item in self.items), Decimal("0")
        )
        self.total = self.subtotal - self.discount + self.shipping_cost
        if self.total < Decimal("0"):
            self.total = Decimal("0")
        self.updated_at = datetime.now(UTC)

    @property
    def item_count(self) -> int:
        return sum(item.quantity for item in self.items)

    @property
    def is_expired(self) -> bool:
        return datetime.now(UTC) > self.expires_at
