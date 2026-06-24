"""Sprint 04: outbound webhook dispatch logs delivery; retry increments attempts."""

from __future__ import annotations

import json
from uuid import uuid4

import pytest
from sqlalchemy import select

from apps.api.src.infrastructure.db.models import Store, WebhookConfig, WebhookDelivery
from apps.api.src.infrastructure.webhooks import dispatch_store_event, retry_delivery


@pytest.mark.asyncio
async def test_dispatch_logs_and_retry(db_session, test_store):
    store = (
        await db_session.execute(select(Store).where(Store.slug == test_store))
    ).scalar_one()

    wh = WebhookConfig(
        id=uuid4(),
        store_id=store.id,
        url="http://127.0.0.1:9/none",  # unreachable -> ok=False, deterministic
        events=json.dumps(["order.shipped"]),
        secret="s3cr3t",
        is_active=True,
    )
    db_session.add(wh)
    await db_session.commit()

    # Subscribed event delivered; unsubscribed event skipped.
    delivered = await dispatch_store_event(
        db_session, store.id, "order.shipped", {"order_id": "1"}
    )
    assert delivered == 1
    skipped = await dispatch_store_event(
        db_session, store.id, "order.delivered", {"order_id": "1"}
    )
    assert skipped == 0
    await db_session.commit()

    d = (
        await db_session.execute(
            select(WebhookDelivery).where(WebhookDelivery.webhook_id == wh.id)
        )
    ).scalar_one()
    assert d.ok is False
    assert d.attempts == 1
    assert d.last_error != ""

    await retry_delivery(db_session, d, wh)
    await db_session.commit()
    assert d.attempts == 2
