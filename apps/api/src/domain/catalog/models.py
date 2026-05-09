from __future__ import annotations

from dataclasses import dataclass, field
from datetime import UTC, datetime
from decimal import Decimal
from enum import StrEnum
from typing import TYPE_CHECKING
from uuid import UUID, uuid4

if TYPE_CHECKING:
    from apps.api.src.domain.catalog.models import Category


class ProductStatus(StrEnum):
    DRAFT = "draft"
    PUBLISHED = "published"
    ARCHIVED = "archived"


class ProductCondition(StrEnum):
    NEW = "new"
    SEMINEW = "seminovo"
    DISPLAY = "vitrine"
    OPEN_BOX = "open_box"
    UNLOCKED = "desbloqueado"


@dataclass
class Brand:
    id: UUID = field(default_factory=uuid4)
    name: str = ""
    slug: str = ""
    description: str = ""
    logo_url: str = ""
    is_active: bool = True
    created_at: datetime = field(default_factory=lambda: datetime.now(UTC))
    updated_at: datetime = field(default_factory=lambda: datetime.now(UTC))


@dataclass
class Category:
    id: UUID = field(default_factory=uuid4)
    name: str = ""
    slug: str = ""
    description: str = ""
    image_url: str = ""
    parent_id: UUID | None = None
    sort_order: int = 0
    is_active: bool = True
    seo_title: str = ""
    seo_description: str = ""
    product_count: int = 0
    created_at: datetime = field(default_factory=lambda: datetime.now(UTC))
    updated_at: datetime = field(default_factory=lambda: datetime.now(UTC))


@dataclass
class ProductImage:
    id: UUID = field(default_factory=uuid4)
    product_id: UUID | None = None
    url: str = ""
    alt_text: str = ""
    sort_order: int = 0
    is_primary: bool = False


@dataclass
class ProductVariant:
    id: UUID = field(default_factory=uuid4)
    product_id: UUID | None = None
    sku: str = ""
    name: str = ""
    color: str = ""
    storage: str = ""
    ram: str = ""
    condition: ProductCondition = ProductCondition.NEW
    price: Decimal = Decimal("0")
    promotional_price: Decimal | None = None
    cost_price: Decimal | None = None
    weight_grams: int = 0
    is_active: bool = True
    stock_quantity: int = 0


@dataclass
class Product:
    id: UUID = field(default_factory=uuid4)
    store_id: UUID | None = None
    name: str = ""
    slug: str = ""
    short_description: str = ""
    description: str = ""
    brand_id: UUID | None = None
    category_id: UUID | None = None
    status: ProductStatus = ProductStatus.DRAFT
    is_featured: bool = False
    tags: list[str] = field(default_factory=list)
    seo_title: str = ""
    seo_description: str = ""
    og_image_url: str = ""
    warranty: str = ""
    accessories_included: str = ""
    invoice_available: bool = False
    battery_health: int | None = None
    imei_serial: str = ""
    model_compatible: str = ""
    material: str = ""
    protection_type: str = ""
    reinforced_edge: bool = False
    created_at: datetime = field(default_factory=lambda: datetime.now(UTC))
    updated_at: datetime = field(default_factory=lambda: datetime.now(UTC))

    variants: list[ProductVariant] = field(default_factory=list)
    images: list[ProductImage] = field(default_factory=list)
    category: Category | None = None

    @property
    def min_price(self) -> Decimal:
        prices = [v.price for v in self.variants if v.is_active]
        if not prices:
            return Decimal("0")
        return min(prices)

    @property
    def min_promotional_price(self) -> Decimal | None:
        promos = [v.promotional_price for v in self.variants if v.is_active and v.promotional_price]
        if not promos:
            return None
        return min(promos)

    @property
    def total_stock(self) -> int:
        return sum(v.stock_quantity for v in self.variants)

    @property
    def is_in_stock(self) -> bool:
        return self.total_stock > 0

    def publish(self) -> None:
        self.status = ProductStatus.PUBLISHED
        self.updated_at = datetime.now(UTC)

    def archive(self) -> None:
        self.status = ProductStatus.ARCHIVED
        self.updated_at = datetime.now(UTC)
