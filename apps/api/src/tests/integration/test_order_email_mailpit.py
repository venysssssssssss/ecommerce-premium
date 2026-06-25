"""Money-path go-live gate (Sprint 01): order confirmation email is delivered.

This is a live test: it sends the real ``order_created`` email template through
SMTP to the local Mailpit instance and asserts the message lands in the inbox via
Mailpit's REST API. It is skipped automatically when Mailpit is unreachable (e.g.
in a CI environment without the dev stack).
"""

from __future__ import annotations

import asyncio
import os
from uuid import uuid4

import httpx
import pytest

from apps.api.src.domain.notifications import (
    ChannelRouter,
    EmailChannel,
    NotificationChannel,
    NotificationEvent,
    NotificationService,
)

MAILPIT_API = os.environ.get("MAILPIT_API_URL", "http://localhost:8025")
SMTP_HOST = os.environ.get("MAILPIT_SMTP_HOST", "localhost")
SMTP_PORT = int(os.environ.get("MAILPIT_SMTP_PORT", "1025"))


async def _mailpit_up() -> bool:
    try:
        async with httpx.AsyncClient(timeout=2.0) as client:
            resp = await client.get(f"{MAILPIT_API}/api/v1/info")
            return resp.status_code == 200
    except (httpx.HTTPError, OSError):
        return False


async def _find_message(recipient: str, *, attempts: int = 15) -> dict | None:
    """Poll Mailpit search for a message addressed to ``recipient``."""
    async with httpx.AsyncClient(timeout=5.0) as client:
        for _ in range(attempts):
            resp = await client.get(
                f"{MAILPIT_API}/api/v1/search", params={"query": f"to:{recipient}"}
            )
            if resp.status_code == 200:
                messages = resp.json().get("messages", [])
                if messages:
                    return messages[0]
            await asyncio.sleep(0.4)
    return None


@pytest.mark.asyncio
async def test_order_created_email_delivered_to_mailpit() -> None:
    if not await _mailpit_up():
        pytest.skip("Mailpit not reachable; live email gate skipped")

    unique = uuid4().hex[:10]
    recipient = f"e2e-{unique}@mailpit.test"
    order_number = f"THU-{unique[:8].upper()}"

    # Drive the real notification pipeline (template render + SMTP) the same way
    # the worker does, but with the email channel pointed at the local Mailpit.
    service = NotificationService(
        router=ChannelRouter(
            adapters={NotificationChannel.EMAIL: EmailChannel(host=SMTP_HOST, port=SMTP_PORT)}
        )
    )
    results = await service.send_notification(
        event_type=NotificationEvent.ORDER_CREATED.value,
        recipient=recipient,
        context={
            "customer_name": "Cliente E2E",
            "order_number": order_number,
            "total": "100.00",
            "payment_method": "pix",
            "items_summary": "1x Produto E2E",
            "delivery_estimate": "3 dias úteis",
            "tracking_url": "https://thuram.test/pedido",
        },
        channels=[NotificationChannel.EMAIL],
    )

    assert results[NotificationChannel.EMAIL] is True

    message = await _find_message(recipient)
    assert message is not None, f"No email delivered to {recipient}"
    assert order_number in message.get("Subject", "")
