from __future__ import annotations

import smtplib
from abc import ABC, abstractmethod
from email.utils import formataddr
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from typing import Any

import structlog

from apps.api.src.core.config import settings
from apps.api.src.domain.notifications.models import NotificationChannel

logger = structlog.get_logger(__name__)


# ============================================================
# Abstract Channel
# ============================================================


class NotificationChannelAdapter(ABC):
    """Abstract base for all notification channels."""

    channel: NotificationChannel

    @abstractmethod
    async def send(
        self,
        to: str,
        subject: str,
        body: str,
        metadata: dict[str, Any] | None = None,
    ) -> bool:
        """Send a notification. Returns True on success."""
        ...


# ============================================================
# Email Channel (store SMTP, global SMTP fallback, Mailpit in dev)
# ============================================================

class EmailChannel(NotificationChannelAdapter):
    channel = NotificationChannel.EMAIL

    def __init__(
        self,
        host: str | None = None,
        port: int | None = None,
        from_address: str | None = None,
    ) -> None:
        self.host = host or settings.smtp_host or settings.mailpit_host
        self.port = port or (settings.smtp_port if settings.smtp_host else settings.mailpit_smtp_port)
        self.from_address = (
            from_address
            or settings.smtp_from_email
            or f"noreply@{settings.store_slug}.com.br"
        )

    async def send(
        self,
        to: str,
        subject: str,
        body: str,
        metadata: dict[str, Any] | None = None,
    ) -> bool:
        try:
            import json

            from apps.api.src.core.security import decrypt_value

            host = self.host
            port = self.port
            from_address = self.from_address
            from_name = settings.smtp_from_name
            user = settings.smtp_user
            password = settings.smtp_password
            use_tls = settings.smtp_use_tls
            use_ssl = settings.smtp_use_ssl

            store = metadata.get("store") if metadata else None
            if store:
                try:
                    s_data = json.loads(store.settings) if store.settings else {}
                except Exception:
                    s_data = {}
                host = s_data.get("smtp_host") or host
                port = int(s_data.get("smtp_port") or port)
                from_address = s_data.get("smtp_from_email") or from_address
                from_name = s_data.get("smtp_from_name") or from_name
                user = s_data.get("smtp_user") or user
                password = decrypt_value(s_data.get("smtp_password", "")) or password

            msg = MIMEMultipart("alternative")
            if from_name:
                msg["From"] = formataddr((from_name, from_address))
            else:
                msg["From"] = from_address
            msg["To"] = to
            msg["Subject"] = subject
            msg.attach(MIMEText(body, "plain", "utf-8"))

            import asyncio

            loop = asyncio.get_running_loop()
            await loop.run_in_executor(
                None,
                self._send_sync,
                to,
                msg.as_string(),
                host,
                port,
                from_address,
                user,
                password,
                use_tls,
                use_ssl,
            )
            logger.info(
                "email_sent",
                to=to,
                subject=subject,
                host=host,
                port=port,
            )
            return True
        except Exception as exc:
            logger.error("email_send_failed", to=to, error=str(exc))
            return False

    def _send_sync(
        self,
        to: str,
        message: str,
        host: str,
        port: int,
        from_address: str,
        user: str = "",
        password: str = "",
        use_tls: bool = True,
        use_ssl: bool = False,
    ) -> None:
        smtp_cls = smtplib.SMTP_SSL if use_ssl or port == 465 else smtplib.SMTP
        with smtp_cls(host, port) as server:
            if use_tls and not use_ssl and port != 465:
                server.starttls()
            if user and password:
                server.login(user, password)
            server.sendmail(from_address, to, message)
# ============================================================
# WhatsApp Channel (fake - logs to console)
# ============================================================


class WhatsAppChannel(NotificationChannelAdapter):
    channel = NotificationChannel.WHATSAPP

    async def send(
        self,
        to: str,
        subject: str,
        body: str,
        metadata: dict[str, Any] | None = None,
    ) -> bool:
        logger.info(
            "whatsapp_sent",
            to=to,
            body=body[:200],
        )
        return True


# ============================================================
# SMS Channel (fake)
# ============================================================


class SMSChannel(NotificationChannelAdapter):
    channel = NotificationChannel.SMS

    async def send(
        self,
        to: str,
        subject: str,
        body: str,
        metadata: dict[str, Any] | None = None,
    ) -> bool:
        logger.info(
            "sms_sent",
            to=to,
            body=body[:200],
        )
        return True


# ============================================================
# Telegram Channel (fake)
# ============================================================


class TelegramChannel(NotificationChannelAdapter):
    channel = NotificationChannel.TELEGRAM

    async def send(
        self,
        to: str,
        subject: str,
        body: str,
        metadata: dict[str, Any] | None = None,
    ) -> bool:
        logger.info(
            "telegram_sent",
            to=to,
            body=body[:200],
        )
        return True


# ============================================================
# Channel Router
# ============================================================


class ChannelRouter:
    """Routes a notification to one or more channel adapters."""

    def __init__(
        self, adapters: dict[NotificationChannel, NotificationChannelAdapter] | None = None
    ) -> None:
        self._adapters: dict[NotificationChannel, NotificationChannelAdapter] = adapters or {}
        self._init_defaults()

    def _init_defaults(self) -> None:
        """Register default adapters for any channel not explicitly provided."""
        defaults: dict[NotificationChannel, type[NotificationChannelAdapter]] = {
            NotificationChannel.EMAIL: EmailChannel,
            NotificationChannel.WHATSAPP: WhatsAppChannel,
            NotificationChannel.SMS: SMSChannel,
            NotificationChannel.TELEGRAM: TelegramChannel,
        }
        for ch, cls in defaults.items():
            if ch not in self._adapters:
                self._adapters[ch] = cls()

    def register(self, channel: NotificationChannel, adapter: NotificationChannelAdapter) -> None:
        self._adapters[channel] = adapter

    def get(self, channel: NotificationChannel) -> NotificationChannelAdapter | None:
        return self._adapters.get(channel)

    async def send(
        self,
        channels: list[NotificationChannel],
        to: str,
        subject: str,
        body: str,
        metadata: dict[str, Any] | None = None,
    ) -> dict[NotificationChannel, bool]:
        """Send through multiple channels. Returns per-channel success dict."""
        results: dict[NotificationChannel, bool] = {}
        for ch in channels:
            adapter = self._adapters.get(ch)
            if adapter is None:
                logger.warning("no_adapter_for_channel", channel=ch)
                results[ch] = False
                continue
            try:
                results[ch] = await adapter.send(to, subject, body, metadata)
            except Exception as exc:
                logger.error("channel_send_error", channel=ch, error=str(exc))
                results[ch] = False
        return results
