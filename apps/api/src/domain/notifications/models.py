from __future__ import annotations

import json
from typing import Protocol, runtime_checkable
from dataclasses import dataclass, field
from enum import StrEnum


class NotificationChannel(StrEnum):
    EMAIL = "email"
    WHATSAPP = "whatsapp"
    SMS = "sms"
    TELEGRAM = "telegram"
    WEBHOOK = "webhook"


class NotificationEvent(StrEnum):
    ORDER_CREATED = "order_created"
    ORDER_PAID = "order_paid"
    ORDER_CONFIRMED = "order_confirmed"
    ORDER_READY_FOR_PICKUP = "order_ready_for_pickup"
    ORDER_SHIPPED = "order_shipped"
    ORDER_OUT_FOR_DELIVERY = "order_out_for_delivery"
    ORDER_DELIVERED = "order_delivered"
    ORDER_CANCELED = "order_canceled"
    ORDER_REFUNDED = "order_refunded"
    ABANDONED_CART = "abandoned_cart"
    LOW_STOCK = "low_stock"
    PROMOTION_CREATED = "promotion_created"


@dataclass
class NotificationMessage:
    id: str = ""
    channel: NotificationChannel = NotificationChannel.EMAIL
    event: NotificationEvent = NotificationEvent.ORDER_CREATED
    recipient: str = ""
    recipient_name: str = ""
    subject: str = ""
    body: str = ""
    template_name: str = ""
    template_vars: dict = field(default_factory=dict)
    metadata: dict = field(default_factory=dict)


@dataclass
class NotificationResult:
    success: bool
    message_id: str = ""
    provider_response: str = ""
    error: str = ""


@runtime_checkable
class NotificationProvider(Protocol):
    async def send(self, message: NotificationMessage) -> NotificationResult:
        ...


class FakeNotificationProvider:
    """Fake notification provider for development and testing."""

    async def send(self, message: NotificationMessage) -> NotificationResult:
        import structlog
        logger = structlog.get_logger(__name__)
        logger.info(
            "fake_notification_sent",
            channel=message.channel,
            event=message.event,
            recipient=message.recipient,
            subject=message.subject,
        )
        return NotificationResult(
            success=True,
            message_id=f"fake_{message.id}",
            provider_response="sent via fake provider",
        )
