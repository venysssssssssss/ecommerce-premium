from __future__ import annotations

from typing import Any

import pytest

from apps.api.src.domain.notifications import NotificationChannel, NotificationService


@pytest.mark.asyncio
async def test_notification_service_forwards_store_metadata_to_email_channel() -> None:
    captured: dict[str, Any] = {}

    class _Router:
        async def send(self, channels, recipient, subject, body, metadata):
            captured["metadata"] = metadata
            return {NotificationChannel.EMAIL: True}

    store = object()
    service = NotificationService(router=_Router())

    await service.send_notification(
        event_type="order_created",
        recipient="cliente@example.com",
        context={"store": store, "order_number": "ABC-123"},
        channels=[NotificationChannel.EMAIL],
    )

    assert captured["metadata"]["store"] is store
    assert captured["metadata"]["event_type"] == "order_created"
