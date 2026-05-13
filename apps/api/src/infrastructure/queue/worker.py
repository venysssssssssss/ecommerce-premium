from __future__ import annotations

import json
from typing import Any

from arq.cron import CronJob
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from apps.api.src.core.config import settings

# Database engine for worker
worker_engine = create_async_engine(settings.database_url)
worker_session = async_sessionmaker(worker_engine, class_=AsyncSession, expire_on_commit=False)


async def process_outbox_events(ctx: dict[str, Any]) -> None:
    """Process pending outbox events."""
    from apps.api.src.core.logging import get_logger
    from apps.api.src.infrastructure.db.models import OutboxEvent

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
                    _ = json.loads(event.payload) if event.payload else {}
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

    from apps.api.src.core.logging import get_logger
    from apps.api.src.infrastructure.db.models import Cart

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


async def process_notifications(ctx: dict[str, Any]) -> None:
    """Process outbox events that should trigger notifications.

    Reads pending outbox events whose ``event_type`` matches a notification
    trigger (order_created, order_paid, etc.), renders the appropriate
    template, sends via NotificationService, and records results.
    """
    import json

    from apps.api.src.core.logging import get_logger
    from apps.api.src.domain.notifications import (
        NotificationChannel,
        NotificationEvent,
        NotificationService,
    )
    from apps.api.src.infrastructure.db.models import OutboxEvent

    logger = get_logger(__name__)
    logger.info("worker_process_notifications_start")

    try:
        async with worker_session() as session:
            from sqlalchemy import select

            # Only pick up events that match notification event types
            valid_events = [e.value for e in NotificationEvent]
            result = await session.execute(
                select(OutboxEvent)
                .where(
                    OutboxEvent.status == "pending",
                    OutboxEvent.event_type.in_(valid_events),
                )
                .limit(50)
            )
            events = result.scalars().all()

            service = NotificationService()

            for event in events:
                try:
                    payload = json.loads(event.payload) if event.payload else {}
                    logger.info(
                        "worker_notification_processing",
                        event_type=event.event_type,
                        aggregate_id=event.aggregate_id,
                    )

                    # Determine recipient and channels from payload
                    recipient = (
                        payload.get("customer_email")
                        or payload.get("recipient")
                        or ""
                    )
                    if not recipient:
                        logger.warning(
                            "worker_notification_no_recipient",
                            event_type=event.event_type,
                            aggregate_id=event.aggregate_id,
                        )
                        event.status = "skipped"
                        continue

                    channels: list[NotificationChannel] = [NotificationChannel.EMAIL]
                    if payload.get("customer_phone"):
                        channels.append(NotificationChannel.WHATSAPP)

                    results = await service.send_notification(
                        event_type=event.event_type,
                        recipient=recipient,
                        context=payload,
                        channels=channels,
                    )

                    all_ok = all(results.values())
                    if all_ok:
                        event.status = "processed"
                    else:
                        failed = [ch.value for ch, ok in results.items() if not ok]
                        logger.warning(
                            "worker_notification_partial_failure",
                            event_type=event.event_type,
                            failed_channels=failed,
                        )
                        event.retry_count += 1
                        if event.retry_count >= event.max_retries:
                            event.status = "dead_letter"
                            logger.error(
                                "worker_notification_dead_letter",
                                event_type=event.event_type,
                                aggregate_id=event.aggregate_id,
                            )
                        # else stays pending for retry

                except Exception as exc:
                    logger.error(
                        "worker_notification_failed",
                        event_type=event.event_type,
                        error=str(exc),
                    )
                    event.retry_count += 1
                    if event.retry_count >= event.max_retries:
                        event.status = "dead_letter"

            await session.commit()
    except Exception as exc:
        logger.error("worker_notifications_batch_failed", error=str(exc))
        raise


async def release_expired_reservations(ctx: dict[str, Any]) -> None:
    """Release expired stock reservations."""
    from datetime import UTC, datetime

    from apps.api.src.core.logging import get_logger
    from apps.api.src.infrastructure.db.models import (
        InventoryLevel,
        StockReservation,
    )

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
                    .values(
                        reserved_quantity=(
                            InventoryLevel.reserved_quantity - reservation.quantity
                        )
                    )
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
        process_notifications,
        cleanup_expired_carts,
        release_expired_reservations,
    ]
    on_startup = startup
    on_shutdown = shutdown
    cron_jobs: list[CronJob] = [
        CronJob(name="process_outbox_events", coroutine=process_outbox_events),  # type: ignore[call-arg]
        CronJob(name="process_notifications", coroutine=process_notifications),  # type: ignore[call-arg]
        CronJob(name="cleanup_expired_carts", coroutine=cleanup_expired_carts,  # type: ignore[call-arg]
                hour={0, 6, 12, 18}),
        CronJob(name="release_expired_reservations", coroutine=release_expired_reservations,  # type: ignore[call-arg]
                minute={0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55}),
    ]
