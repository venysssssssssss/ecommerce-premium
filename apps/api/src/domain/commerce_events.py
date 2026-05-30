from __future__ import annotations

from typing import Any
from uuid import UUID

from prometheus_client import Counter
from sqlalchemy.ext.asyncio import AsyncSession

from apps.api.src.core.logging import get_logger
from apps.api.src.domain.events.outbox import emit_event

logger = get_logger(__name__)

commerce_events_total = Counter(
    "commerce_events_total",
    "Total commerce events emitted by the API.",
    ["aggregate_type", "event"],
)

COMMERCE_EVENTS = {
    "tenant.onboarding_started",
    "tenant.onboarding_completed",
    "product.created",
    "cart.created",
    "cart.shared_whatsapp",
    "checkout.started",
    "payment.created",
    "payment.approved",
    "campaign.flash_pix_created",
    "assisted_sale.created",
    "customer.whatsapp_opt_in",
}


async def emit_commerce_event(
    session: AsyncSession,
    *,
    event: str,
    store_id: UUID | str | None,
    tenant_id: UUID | str | None,
    aggregate_type: str,
    aggregate_id: UUID | str,
    payload: dict[str, Any] | None = None,
) -> None:
    if event not in COMMERCE_EVENTS:
        raise ValueError(f"Unknown commerce event: {event}")

    event_payload: dict[str, Any] = {
        "event": event,
        "store_id": str(store_id) if store_id else None,
        "tenant_id": str(tenant_id) if tenant_id else None,
        **(payload or {}),
    }
    await emit_event(
        session=session,
        aggregate_type=aggregate_type,
        aggregate_id=str(aggregate_id),
        event_type=event,
        payload=event_payload,
    )
    commerce_events_total.labels(aggregate_type=aggregate_type, event=event).inc()
    logger.info(
        "commerce_event",
        commerce_event=event,
        store_id=event_payload["store_id"],
        tenant_id=event_payload["tenant_id"],
        aggregate_type=aggregate_type,
        aggregate_id=str(aggregate_id),
        **{k: v for k, v in event_payload.items() if k not in {"event", "store_id", "tenant_id"}},
    )
