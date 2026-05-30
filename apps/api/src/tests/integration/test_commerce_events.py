from __future__ import annotations

import json
from uuid import uuid4

import pytest
from prometheus_client import REGISTRY, generate_latest
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from apps.api.src.domain.commerce_events import emit_commerce_event
from apps.api.src.infrastructure.db.models import OutboxEvent


async def test_emit_commerce_event_records_outbox_payload(
    db_session: AsyncSession,
) -> None:
    store_id = uuid4()
    tenant_id = uuid4()
    product_id = uuid4()

    await emit_commerce_event(
        db_session,
        event="product.created",
        store_id=store_id,
        tenant_id=tenant_id,
        aggregate_type="product",
        aggregate_id=product_id,
        payload={"source": "admin"},
    )
    await db_session.commit()

    result = await db_session.execute(
        select(OutboxEvent).where(OutboxEvent.event_type == "product.created")
    )
    event = result.scalar_one()
    payload = json.loads(event.payload)

    assert event.aggregate_type == "product"
    assert event.aggregate_id == str(product_id)
    assert payload == {
        "event": "product.created",
        "store_id": str(store_id),
        "tenant_id": str(tenant_id),
        "source": "admin",
    }

    metrics = generate_latest(REGISTRY).decode()
    assert 'commerce_events_total{aggregate_type="product",event="product.created"}' in metrics


async def test_emit_commerce_event_rejects_unknown_event(
    db_session: AsyncSession,
) -> None:
    with pytest.raises(ValueError, match="Unknown commerce event"):
        await emit_commerce_event(
            db_session,
            event="unknown.event",
            store_id=None,
            tenant_id=None,
            aggregate_type="demo",
            aggregate_id=uuid4(),
        )
