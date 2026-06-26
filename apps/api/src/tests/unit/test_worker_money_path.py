from __future__ import annotations

import json
from uuid import uuid4

import pytest
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from apps.api.src.domain.notifications import NotificationEvent
from apps.api.src.infrastructure.db.models import OutboxEvent
from apps.api.src.infrastructure.queue import worker


class _SessionContext:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def __aenter__(self) -> AsyncSession:
        return self.session

    async def __aexit__(self, exc_type, exc, tb) -> None:
        return None


@pytest.mark.asyncio
async def test_generic_outbox_worker_does_not_process_notification_events(
    db_session: AsyncSession,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    event = OutboxEvent(
        id=uuid4(),
        aggregate_type="order",
        aggregate_id=str(uuid4()),
        event_type=NotificationEvent.ORDER_CREATED.value,
        payload=json.dumps({"customer_email": "maria@example.com"}),
        status="pending",
    )
    db_session.add(event)
    await db_session.commit()

    monkeypatch.setattr(worker, "worker_session", lambda: _SessionContext(db_session))

    await worker.process_outbox_events({})

    result = await db_session.execute(select(OutboxEvent).where(OutboxEvent.id == event.id))
    refreshed = result.scalar_one()
    assert refreshed.status == "pending"
    assert refreshed.retry_count == 0


@pytest.mark.asyncio
async def test_notification_worker_loads_store_from_payload_store_id() -> None:
    store_id = uuid4()
    expected_store = object()

    class _Session:
        async def get(self, model, pk):
            self.model = model
            self.pk = pk
            return expected_store

    session = _Session()

    store = await worker._load_store_for_notification(session, {"store_id": str(store_id)})

    assert store is expected_store
    assert session.pk == store_id
