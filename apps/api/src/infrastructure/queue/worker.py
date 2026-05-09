from __future__ import annotations

import json
from typing import Any

from arq.worker import Worker
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from apps.api.src.core.config import settings

# Database engine for worker
worker_engine = create_async_engine(settings.database_url)
worker_session = async_sessionmaker(worker_engine, class_=AsyncSession, expire_on_commit=False)


async def process_outbox_events(ctx: dict[str, Any]) -> None:
    """Process pending outbox events."""
    from apps.api.src.infrastructure.db.models import OutboxEvent
    from apps.api.src.core.logging import get_logger

    logger = get_logger(__name__)
    logger.info("worker_process_outbox_start")

    try:
        async with worker_session() as session:
            result = await session.execute(
                select(OutboxEvent)
                .where(OutboxEvent.status == "pending")
                .limit(50)
            )
            events = result.scalars().all()

            for event in events:
                try:
                    payload = json.loads(event.payload) if event.payload else {}
                    logger.info(
                        "worker_event_processing",
                        event_type=event.event_type,
                        aggregate_id=event.aggregate_id,
                    )

                    # TODO: Dispatch to specific handlers based on event_type
                    # e.g., NotificationHandler, SearchIndexHandler, etc.

                    event.status = "processed"
                    event.processed_at = None  # Will be set by DB default
                except Exception as e:
                    logger.error("worker_event_failed", error=str(e))
                    event.retry_count += 1
                    if event.retry_count >= event.max_retries:
                        event.status = "dead_letter"

            await session.commit()
    except Exception as e:
        logger.error("worker_outbox_failed", error=str(e))
        raise


async def cleanup_expired_carts(ctx: dict[str, Any]) -> None:
    """Remove expired anonymous carts."""
    from datetime import UTC, datetime

    from apps.api.src.infrastructure.db.models import Cart
    from apps.api.src.core.logging import get_logger

    logger = get_logger(__name__)

    try:
        async with worker_session() as session:
            result = await session.execute(
                select(Cart).where(Cart.expires_at < datetime.now(UTC))
            )
            expired = result.scalars().all()

            for cart in expired:
                await session.delete(cart)

            await session.commit()
            logger.info("worker_cleanup_carts", count=len(expired))
    except Exception as e:
        logger.error("worker_cleanup_carts_failed", error=str(e))


async def release_expired_reservations(ctx: dict[str, Any]) -> None:
    """Release expired stock reservations."""
    from datetime import UTC, datetime

    from apps.api.src.infrastructure.db.models import (
        InventoryLevel,
        StockReservation,
    )
    from apps.api.src.core.logging import get_logger

    logger = get_logger(__name__)

    try:
        async with worker_session() as session:
            result = await session.execute(
                select(StockReservation).where(
                    StockReservation.expires_at < datetime.now(UTC)
                )
            )
            expired = result.scalars().all()

            for reservation in expired:
                # Release stock
                await session.execute(
                    update(InventoryLevel)
                    .where(InventoryLevel.variant_id == reservation.variant_id)
                    .values(reserved_quantity=InventoryLevel.reserved_quantity - reservation.quantity)
                )
                await session.delete(reservation)

            await session.commit()
            logger.info("worker_release_reservations", count=len(expired))
    except Exception as e:
        logger.error("worker_release_reservations_failed", error=str(e))


async def startup(ctx: dict[str, Any]) -> None:
    from apps.api.src.core.logging import get_logger

    logger = get_logger(__name__)
    logger.info("worker_startup")


async def shutdown(ctx: dict[str, Any]) -> None:
    from apps.api.src.core.logging import get_logger

    logger = get_logger(__name__)
    logger.info("worker_shutdown")


class WorkerSettings:
    redis_settings = settings.redis_queue_url
    functions = [
        process_outbox_events,
        cleanup_expired_carts,
        release_expired_reservations,
    ]
    on_startup = startup
    on_shutdown = shutdown
    cron_jobs = [
        {"name": "process_outbox_events", "cron": "*/1 * * * *"},
        {"name": "cleanup_expired_carts", "cron": "0 */6 * * *"},
        {"name": "release_expired_reservations", "cron": "*/5 * * * *"},
    ]
