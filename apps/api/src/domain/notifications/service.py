from __future__ import annotations

from typing import Any

import structlog

from apps.api.src.domain.notifications.channels import ChannelRouter
from apps.api.src.domain.notifications.models import NotificationChannel
from apps.api.src.domain.notifications.templates import (
    DEFAULT_TEMPLATES,
    NotificationTemplate,
    TemplateEngine,
)

logger = structlog.get_logger(__name__)


class NotificationService:
    """Orchestrates template rendering and multi-channel delivery."""

    def __init__(
        self,
        router: ChannelRouter | None = None,
        templates: list[NotificationTemplate] | None = None,
        engine: TemplateEngine | None = None,
    ) -> None:
        self._router = router or ChannelRouter()
        self._templates = templates or DEFAULT_TEMPLATES
        self._engine = engine or TemplateEngine()
        # Index templates for fast lookup
        self._template_index: dict[tuple[str, NotificationChannel], NotificationTemplate] = {}
        for tpl in self._templates:
            self._template_index[(tpl.event_type, tpl.channel)] = tpl

    async def send_notification(
        self,
        event_type: str,
        recipient: str,
        context: dict[str, Any],
        channels: list[NotificationChannel] | None = None,
    ) -> dict[NotificationChannel, bool]:
        """Send a notification for an event to a recipient.

        Args:
            event_type: Matches NotificationEvent values (e.g. ``order_created``).
            recipient: Email address, phone number, or chat ID depending on channel.
            context: Template variables (customer_name, order_number, total, etc.).
            channels: List of channels to send through. If None, uses EMAIL only.

        Returns:
            Per-channel success dict.
        """
        if channels is None:
            channels = [NotificationChannel.EMAIL]

        subject = ""
        body = f"Event: {event_type}"
        results: dict[NotificationChannel, bool] = {}

        for ch in channels:
            if ch == NotificationChannel.WHATSAPP and not _has_whatsapp_consent(context):
                logger.info(
                    "whatsapp_notification_blocked_no_consent",
                    event_type=event_type,
                    recipient=recipient,
                )
                results[ch] = False
                continue

            tpl = self._get_template(event_type, ch)
            if tpl is not None:
                try:
                    subject, body = self._engine.render(tpl, context)
                except Exception as exc:
                    logger.error(
                        "template_render_failed",
                        event_type=event_type,
                        channel=ch,
                        error=str(exc),
                    )
                    results[ch] = False
                    continue
            else:
                logger.warning(
                    "no_template_found",
                    event_type=event_type,
                    channel=ch,
                )

            metadata = {"event_type": event_type}
            if context.get("store") is not None:
                metadata["store"] = context["store"]

            results.update(await self._router.send([ch], recipient, subject, body, metadata))

        return results

    def _get_template(
        self, event_type: str, channel: NotificationChannel
    ) -> NotificationTemplate | None:
        return self._template_index.get((event_type, channel))

    def add_template(self, template: NotificationTemplate) -> None:
        self._template_index[(template.event_type, template.channel)] = template
        self._templates.append(template)


def _has_whatsapp_consent(context: dict[str, Any]) -> bool:
    if context.get("whatsapp_opt_in") is True:
        return True

    consent = context.get("consent") or context.get("whatsapp_consent")
    if isinstance(consent, dict):
        return bool(
            consent.get("opted_in") is True
            or consent.get("whatsapp_opt_in") is True
            or consent.get("whatsapp") is True
        )

    return False
