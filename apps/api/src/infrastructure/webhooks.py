"""Outbound store webhook dispatch + delivery logging (inspector + retry).

ponytail: synchronous HTTP post on the request thread. Fine for low volume;
move to the outbox/worker if delivery latency or retries-at-scale start to matter.
"""

from __future__ import annotations

import json
from uuid import UUID

import httpx
from sqlalchemy.ext.asyncio import AsyncSession

from apps.api.src.core.security import sign_webhook_payload
from apps.api.src.infrastructure.db.models import WebhookConfig, WebhookDelivery


async def _post(url: str, payload_str: str, secret: str) -> tuple[int, bool, str]:
    """POST a signed payload. Returns (status_code, ok, last_error)."""
    signature = sign_webhook_payload(payload_str, secret)
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            resp = await client.post(
                url,
                content=payload_str,
                headers={
                    "X-Thuram-Signature": signature,
                    "Content-Type": "application/json",
                },
            )
        return resp.status_code, resp.is_success, ""
    except Exception as exc:
        return 0, False, str(exc)


async def deliver_webhook(
    db: AsyncSession, webhook: WebhookConfig, event_type: str, payload_str: str
) -> WebhookDelivery:
    """Send one event to one webhook and record the attempt."""
    status_code, ok, last_error = await _post(webhook.url, payload_str, webhook.secret)
    delivery = WebhookDelivery(
        webhook_id=webhook.id,
        store_id=webhook.store_id,
        event_type=event_type,
        payload=payload_str,
        status_code=status_code,
        ok=ok,
        attempts=1,
        last_error=last_error,
    )
    db.add(delivery)
    await db.flush()
    return delivery


async def retry_delivery(
    db: AsyncSession, delivery: WebhookDelivery, webhook: WebhookConfig
) -> WebhookDelivery:
    """Re-send a stored delivery payload, incrementing the attempt counter."""
    status_code, ok, last_error = await _post(webhook.url, delivery.payload, webhook.secret)
    delivery.status_code = status_code
    delivery.ok = ok
    delivery.attempts += 1
    delivery.last_error = last_error
    await db.flush()
    return delivery


async def dispatch_store_event(
    db: AsyncSession, store_id: UUID, event_type: str, payload: dict
) -> int:
    """Deliver an event to all active webhooks of a store subscribed to it.

    A webhook with an empty event list receives everything. Best-effort: a
    failed POST is logged (ok=False) but never raises to the caller.
    """
    from sqlalchemy import select

    webhooks = (
        await db.execute(
            select(WebhookConfig).where(
                WebhookConfig.store_id == store_id,
                WebhookConfig.is_active.is_(True),
            )
        )
    ).scalars().all()

    payload_str = json.dumps({"event": event_type, **payload})
    delivered = 0
    for wh in webhooks:
        events = json.loads(wh.events) if wh.events else []
        if events and event_type not in events:
            continue
        await deliver_webhook(db, wh, event_type, payload_str)
        delivered += 1
    return delivered
