from __future__ import annotations

import asyncio
import time
from dataclasses import dataclass, field
from typing import Any

import structlog

logger = structlog.get_logger(__name__)


# ============================================================
# Retry Policy
# ============================================================


@dataclass
class RetryPolicy:
    """Configuration for exponential backoff retries."""

    max_retries: int = 5
    backoff_base: float = 2.0  # exponential base (seconds)
    max_delay: float = 3600.0  # max delay in seconds (1 hour)

    def delay_for_attempt(self, attempt: int) -> float:
        """Return the delay in seconds for the given attempt (1-indexed)."""
        # Exponential backoff: base^attempt, capped at max_delay
        raw = self.backoff_base**attempt
        return min(raw, self.max_delay)


# ============================================================
# Dead-Letter Entry
# ============================================================


@dataclass
class DeadLetterEntry:
    """A notification that failed after all retries."""

    notification_id: str
    event_type: str
    recipient: str
    channel: str
    last_error: str
    attempt_count: int
    failed_at: float = field(default_factory=time.time)
    context: dict[str, Any] = field(default_factory=dict)


# ============================================================
# Dead-Letter Store (in-memory, can be replaced by DB later)
# ============================================================


class DeadLetterStore:
    """Stores notifications that exhausted all retries."""

    def __init__(self) -> None:
        self._entries: list[DeadLetterEntry] = []

    def add(self, entry: DeadLetterEntry) -> None:
        self._entries.append(entry)
        logger.warning(
            "dead_letter_added",
            notification_id=entry.notification_id,
            event_type=entry.event_type,
            channel=entry.channel,
            attempts=entry.attempt_count,
            error=entry.last_error,
        )

    def get_all(self) -> list[DeadLetterEntry]:
        return list(self._entries)

    def count(self) -> int:
        return len(self._entries)

    def clear(self) -> None:
        self._entries.clear()


# ============================================================
# Retry Manager
# ============================================================


class RetryManager:
    """Tracks retry attempts and manages dead-lettering.

    Usage::

        mgr = RetryManager()
        success = await mgr.execute_with_retry(
            notification_id="abc",
            event_type="order_created",
            recipient="user@example.com",
            channel="email",
            send_fn=lambda: channel.send(...),
        )
    """

    def __init__(
        self,
        policy: RetryPolicy | None = None,
        dead_letter_store: DeadLetterStore | None = None,
    ) -> None:
        self.policy = policy or RetryPolicy()
        self.dead_letter = dead_letter_store or DeadLetterStore()
        self._attempts: dict[str, int] = {}

    async def execute_with_retry(
        self,
        notification_id: str,
        event_type: str,
        recipient: str,
        channel: str,
        send_fn: Any,  # async callable returning bool
        context: dict[str, Any] | None = None,
    ) -> bool:
        """Execute a send with retry backing off exponentially.

        Returns True if sent successfully, False if dead-lettered.
        """
        attempt = self._attempts.get(notification_id, 0)

        while attempt < self.policy.max_retries:
            attempt += 1
            self._attempts[notification_id] = attempt

            try:
                success = await send_fn()
                if success:
                    self._attempts.pop(notification_id, None)
                    return True
            except Exception as exc:
                logger.error(
                    "retry_attempt_failed",
                    notification_id=notification_id,
                    attempt=attempt,
                    max_retries=self.policy.max_retries,
                    error=str(exc),
                )
                last_error = str(exc)
                break  # exception during send means we count it as a failed attempt
            else:
                last_error = "send returned False"

            if attempt >= self.policy.max_retries:
                break

            delay = self.policy.delay_for_attempt(attempt)
            logger.info(
                "retry_backing_off",
                notification_id=notification_id,
                attempt=attempt,
                delay_seconds=delay,
            )
            await asyncio.sleep(delay)

        # Dead-letter
        self.dead_letter.add(
            DeadLetterEntry(
                notification_id=notification_id,
                event_type=event_type,
                recipient=recipient,
                channel=channel,
                last_error=last_error,
                attempt_count=attempt,
                context=context or {},
            )
        )
        return False
