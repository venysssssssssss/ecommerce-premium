from __future__ import annotations

import json
from typing import Any

from arq.connections import RedisSettings
from arq.cron import cron
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from apps.api.src.core.config import settings
from apps.api.src.domain.notifications import NotificationChannel, NotificationService

# Database engine for worker
worker_engine = create_async_engine(settings.database_url)
worker_session = async_sessionmaker(worker_engine, class_=AsyncSession, expire_on_commit=False)


async def process_outbox_events(ctx: dict[str, Any]) -> None:
    """Process pending outbox events."""
    from apps.api.src.core.logging import get_logger
    from apps.api.src.domain.notifications import NotificationEvent
    from apps.api.src.infrastructure.db.models import OutboxEvent

    logger = get_logger(__name__)
    logger.info("worker_process_outbox_start")
    notification_event_types = {event.value for event in NotificationEvent}

    try:
        async with worker_session() as session:
            result = await session.execute(
                select(OutboxEvent)
                .where(
                    OutboxEvent.status == "pending",
                    OutboxEvent.event_type.not_in(notification_event_types),
                )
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
            result = await session.execute(select(Cart).where(Cart.expires_at < datetime.now(UTC)))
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
    from apps.api.src.domain.notifications import NotificationEvent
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
                    recipient = payload.get("customer_email") or payload.get("recipient") or ""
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

                    store = await _load_store_for_notification(session, payload)
                    if store is not None:
                        payload["store"] = store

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


async def _load_store_for_notification(
    session: AsyncSession, payload: dict[str, Any]
) -> Any | None:
    """Load store config used by SMTP and template metadata."""
    from uuid import UUID

    from apps.api.src.infrastructure.db.models import Store

    raw_store_id = payload.get("store_id")
    if not raw_store_id:
        return None

    try:
        store_id = UUID(str(raw_store_id))
    except ValueError:
        return None

    return await session.get(Store, store_id)


async def release_expired_reservations(ctx: dict[str, Any]) -> None:
    """Release expired stock reservations."""
    from apps.api.src.core.logging import get_logger
    from apps.api.src.infrastructure.services.stock_reservations import (
        release_expired_reservations as release_reservations,
    )

    logger = get_logger(__name__)

    try:
        async with worker_session() as session:
            released = await release_reservations(session)
            await session.commit()
            logger.info("worker_release_reservations", count=released)
    except Exception as e:
        logger.error("worker_release_reservations_failed", error=str(e))


async def suspend_overdue_accounts(ctx: dict[str, Any]) -> None:
    """Dunning sweep: suspend expired trials and past_due subscriptions past grace."""
    from apps.api.src.core.logging import get_logger
    from apps.api.src.domain.billing import suspend_overdue_accounts as suspend_accounts

    logger = get_logger(__name__)

    try:
        async with worker_session() as session:
            count = await suspend_accounts(session)
            logger.info("worker_suspend_overdue_accounts", count=count)
    except Exception as e:
        logger.error("worker_suspend_overdue_accounts_failed", error=str(e))


async def reindex_search(ctx: dict[str, Any]) -> None:
    """Full rebuild of the product search index (safety net for drift)."""
    from apps.api.src.core.logging import get_logger
    from apps.api.src.infrastructure.search import reindex_all

    logger = get_logger(__name__)

    try:
        async with worker_session() as session:
            count = await reindex_all(session)
            logger.info("worker_reindex_search", count=count)
    except Exception as e:
        logger.error("worker_reindex_search_failed", error=str(e))


async def startup(ctx: dict[str, Any]) -> None:
    from apps.api.src.core.logging import get_logger

    logger = get_logger(__name__)
    logger.info("worker_startup")


async def shutdown(ctx: dict[str, Any]) -> None:
    from apps.api.src.core.logging import get_logger

    logger = get_logger(__name__)
    logger.info("worker_shutdown")


class WorkerSettings:
    redis_settings = RedisSettings.from_dsn(settings.redis_queue_url)
    functions = [
        process_outbox_events,
        process_notifications,
        cleanup_expired_carts,
        release_expired_reservations,
        suspend_overdue_accounts,
        reindex_search,
    ]
    on_startup = startup
    on_shutdown = shutdown
    cron_jobs = [
        cron(process_outbox_events, name="process_outbox_events"),
        cron(process_notifications, name="process_notifications"),
        cron(
            cleanup_expired_carts,
            name="cleanup_expired_carts",
            hour={0, 6, 12, 18},
        ),
        cron(
            release_expired_reservations,
            name="release_expired_reservations",
            minute={0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55},
        ),
        cron(reindex_search, name="reindex_search", hour={3}, minute={30}),
        cron(suspend_overdue_accounts, name="suspend_overdue_accounts", hour={2}, minute={0}),
    ]
