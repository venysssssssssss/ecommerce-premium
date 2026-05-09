from __future__ import annotations

from dataclasses import dataclass, field
from datetime import UTC, datetime
from enum import StrEnum
from uuid import UUID, uuid4


class InventoryMovementType(StrEnum):
    ADJUSTMENT = "adjustment"
    RESERVATION = "reservation"
    RELEASE = "release"
    DEDUCTION = "deduction"
    REPLENISHMENT = "replenishment"
    RETURN = "return"


@dataclass
class StockLocation:
    id: UUID = field(default_factory=uuid4)
    store_id: UUID | None = None
    name: str = ""
    code: str = ""
    is_active: bool = True


@dataclass
class InventoryLevel:
    id: UUID = field(default_factory=uuid4)
    variant_id: UUID | None = None
    location_id: UUID | None = None
    quantity: int = 0
    reserved_quantity: int = 0
    low_stock_threshold: int = 5

    @property
    def available_quantity(self) -> int:
        return max(0, self.quantity - self.reserved_quantity)

    @property
    def is_low_stock(self) -> bool:
        return self.available_quantity <= self.low_stock_threshold


@dataclass
class StockReservation:
    id: UUID = field(default_factory=uuid4)
    variant_id: UUID | None = None
    cart_id: UUID | None = None
    quantity: int = 0
    reserved_at: datetime = field(default_factory=lambda: datetime.now(UTC))
    expires_at: datetime = field(
        default_factory=lambda: datetime.now(UTC).replace(minute=datetime.now(UTC).minute + 15)
    )

    @property
    def is_expired(self) -> bool:
        return datetime.now(UTC) > self.expires_at


@dataclass
class InventoryMovement:
    id: UUID = field(default_factory=uuid4)
    variant_id: UUID | None = None
    location_id: UUID | None = None
    type: InventoryMovementType = InventoryMovementType.ADJUSTMENT
    quantity_change: int = 0
    reason: str = ""
    performed_by: UUID | None = None
    created_at: datetime = field(default_factory=lambda: datetime.now(UTC))
