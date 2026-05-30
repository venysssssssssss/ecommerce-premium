from __future__ import annotations

from dataclasses import dataclass, field
from datetime import UTC, datetime
from enum import StrEnum
from uuid import UUID, uuid4


class OrderStatus(StrEnum):
    PENDING_PAYMENT = "pending_payment"
    PAYMENT_UNDER_REVIEW = "payment_under_review"
    PAID = "paid"
    CONFIRMED = "confirmed"
    PICKING = "picking"
    READY_FOR_PICKUP = "ready_for_pickup"
    SHIPPED = "shipped"
    OUT_FOR_DELIVERY = "out_for_delivery"
    DELIVERED = "delivered"
    CANCELED = "canceled"
    REFUNDED = "refunded"
    RETURN_REQUESTED = "return_requested"
    RETURNED = "returned"
    FAILED = "failed"


# Valid transitions
VALID_TRANSITIONS: dict[OrderStatus, set[OrderStatus]] = {
    OrderStatus.PENDING_PAYMENT: {OrderStatus.PAID, OrderStatus.CANCELED, OrderStatus.FAILED},
    OrderStatus.PAYMENT_UNDER_REVIEW: {OrderStatus.PAID, OrderStatus.CANCELED, OrderStatus.FAILED},
    OrderStatus.PAID: {OrderStatus.CONFIRMED, OrderStatus.CANCELED},
    OrderStatus.CONFIRMED: {OrderStatus.PICKING, OrderStatus.CANCELED, OrderStatus.SHIPPED},
    OrderStatus.PICKING: {OrderStatus.READY_FOR_PICKUP, OrderStatus.SHIPPED, OrderStatus.CANCELED},
    OrderStatus.READY_FOR_PICKUP: {OrderStatus.DELIVERED, OrderStatus.CANCELED},
    OrderStatus.SHIPPED: {OrderStatus.OUT_FOR_DELIVERY, OrderStatus.CANCELED},
    OrderStatus.OUT_FOR_DELIVERY: {OrderStatus.DELIVERED},
    OrderStatus.DELIVERED: {OrderStatus.RETURN_REQUESTED},
    OrderStatus.CANCELED: {OrderStatus.REFUNDED},
    OrderStatus.REFUNDED: set(),
    OrderStatus.RETURN_REQUESTED: {OrderStatus.RETURNED, OrderStatus.CANCELED},
    OrderStatus.RETURNED: {OrderStatus.REFUNDED},
    OrderStatus.FAILED: {OrderStatus.PENDING_PAYMENT},
}


class PaymentMethod(StrEnum):
    PIX = "pix"
    CASH_ON_DELIVERY = "cash_on_delivery"
    PICKUP_PAYMENT = "pickup_payment"
    PAYMENT_LINK = "payment_link"


class ShippingMethod(StrEnum):
    STORE_PICKUP = "store_pickup"
    LOCAL_DELIVERY = "local_delivery"
    DELIVERY = "delivery"


@dataclass
class OrderItem:
    id: UUID = field(default_factory=uuid4)
    order_id: UUID | None = None
    variant_id: UUID | None = None
    product_name: str = ""
    variant_name: str = ""
    sku: str = ""
    quantity: int = 1
    unit_price: str = "0"
    total_price: str = "0"
    image_url: str = ""


@dataclass
class OrderAddress:
    id: UUID = field(default_factory=uuid4)
    order_id: UUID | None = None
    type: str = "shipping"
    street: str = ""
    number: str = ""
    complement: str = ""
    neighborhood: str = ""
    city: str = ""
    state: str = ""
    zip_code: str = ""
    recipient_name: str = ""
    recipient_phone: str = ""


@dataclass
class OrderPayment:
    id: UUID = field(default_factory=uuid4)
    order_id: UUID | None = None
    method: PaymentMethod = PaymentMethod.PIX
    amount: str = "0"
    status: str = "pending"
    external_id: str = ""
    pix_code: str = ""
    pix_qr_code_url: str = ""
    boleto_url: str = ""
    redirect_url: str = ""
    paid_at: datetime | None = None


@dataclass
class OrderStatusHistory:
    id: UUID = field(default_factory=uuid4)
    order_id: UUID | None = None
    old_status: str = ""
    new_status: str = ""
    changed_by: UUID | None = None
    reason: str = ""
    note: str = ""
    created_at: datetime = field(default_factory=lambda: datetime.now(UTC))


@dataclass
class Order:
    id: UUID = field(default_factory=uuid4)
    store_id: UUID | None = None
    order_number: str = ""
    customer_id: UUID | None = None
    customer_name: str = ""
    customer_email: str = ""
    customer_phone: str = ""
    status: OrderStatus = OrderStatus.PENDING_PAYMENT
    subtotal: str = "0"
    discount: str = "0"
    shipping_cost: str = "0"
    total: str = "0"
    coupon_code: str = ""
    shipping_method: ShippingMethod = ShippingMethod.DELIVERY
    tracking_code: str = ""
    notes: str = ""
    created_at: datetime = field(default_factory=lambda: datetime.now(UTC))
    updated_at: datetime = field(default_factory=lambda: datetime.now(UTC))

    items: list[OrderItem] = field(default_factory=list)
    addresses: list[OrderAddress] = field(default_factory=list)
    payments: list[OrderPayment] = field(default_factory=list)
    status_history: list[OrderStatusHistory] = field(default_factory=list)

    def can_transition_to(self, target: OrderStatus) -> bool:
        return target in VALID_TRANSITIONS.get(self.status, set())

    def transition_to(self, target: OrderStatus, reason: str = "") -> None:
        if not self.can_transition_to(target):
            raise ValueError(f"Cannot transition from {self.status} to {target}")
        self.status = target
        self.updated_at = datetime.now(UTC)
        self.status_history.append(
            OrderStatusHistory(
                order_id=self.id,
                old_status=self.status.value,
                new_status=target.value,
                reason=reason,
            )
        )
