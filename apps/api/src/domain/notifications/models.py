from __future__ import annotations

import uuid as _uuid
from dataclasses import dataclass, field
from datetime import UTC, datetime
from enum import StrEnum
from typing import Any, Protocol, runtime_checkable

from sqlalchemy import Boolean, DateTime, Integer, String, Text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from apps.api.src.infrastructure.db.models import Base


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
    CUSTOM_DESIGN_REQUESTED = "custom_design_requested"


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
    template_vars: dict[str, Any] = field(default_factory=dict)
    metadata: dict[str, Any] = field(default_factory=dict)


@dataclass
class NotificationResult:
    success: bool
    message_id: str = ""
    provider_response: str = ""
    error: str = ""


@runtime_checkable
class NotificationProvider(Protocol):
    async def send(self, message: NotificationMessage) -> NotificationResult: ...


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


# ============================================================
# SQLAlchemy ORM models (DB storage)
# ============================================================


class NotificationTemplateModel(Base):
    """DB-backed notification template (optional persistent storage)."""

    __tablename__ = "notification_templates"
    __table_args__ = {"extend_existing": True}

    id: Mapped[_uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=_uuid.uuid4
    )
    template_id: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    channel: Mapped[str] = mapped_column(String(50), index=True)
    event_type: Mapped[str] = mapped_column(String(100), index=True)
    subject_template: Mapped[str] = mapped_column(Text)
    body_template: Mapped[str] = mapped_column(Text)
    locale: Mapped[str] = mapped_column(String(10), default="pt-BR")
    use_jinja2: Mapped[bool] = mapped_column(Boolean, default=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(UTC)
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(UTC),
        onupdate=lambda: datetime.now(UTC),
    )


class NotificationLog(Base):
    """Tracks every sent or failed notification."""

    __tablename__ = "notification_logs"
    __table_args__ = {"extend_existing": True}

    id: Mapped[_uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=_uuid.uuid4
    )
    event_type: Mapped[str] = mapped_column(String(100), index=True)
    channel: Mapped[str] = mapped_column(String(50), index=True)
    recipient: Mapped[str] = mapped_column(String(500))
    subject: Mapped[str] = mapped_column(Text, default="")
    body: Mapped[str] = mapped_column(Text, default="")
    success: Mapped[bool] = mapped_column(Boolean, index=True)
    error_message: Mapped[str] = mapped_column(Text, default="")
    provider_response: Mapped[str] = mapped_column(Text, default="")
    attempt_count: Mapped[int] = mapped_column(Integer, default=1)
    metadata_json: Mapped[str] = mapped_column(Text, default="{}")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(UTC), index=True
    )
