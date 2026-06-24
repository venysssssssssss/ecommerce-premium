"""Idempotency support for critical POST endpoints.

Implements idempotency-key pattern:
- Client sends Idempotency-Key header on POST requests
- First request: processed normally, response stored for 24h
- Subsequent requests with same key: return stored response
- Keys expire after 24h via DB TTL

Supported endpoints: create order, create product, process refund
"""

from __future__ import annotations

import json
from datetime import UTC, datetime, timedelta
from typing import Any, cast

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from apps.api.src.infrastructure.db.models import IdempotencyKey


async def check_idempotency(
    db: AsyncSession,
    key: str,
) -> dict[str, Any] | None:
    """Check if an idempotency key already exists and return stored response.

    Returns None if key is new (request should proceed).
    Returns the stored response dict if key already exists (short-circuit).
    """
    if not key:
        return None

    result = await db.execute(
        select(IdempotencyKey).where(
            IdempotencyKey.key == key,
            IdempotencyKey.expires_at > datetime.now(UTC),
        )
    )
    existing = result.scalar_one_or_none()
    if existing:
        try:
            return cast("dict[str, Any]", json.loads(existing.response))
        except (json.JSONDecodeError, TypeError):
            return None
    return None


async def store_idempotency(
    db: AsyncSession,
    key: str,
    response: dict[str, Any],
) -> None:
    """Store a response for an idempotency key (24h TTL)."""
    if not key:
        return

    now = datetime.now(UTC)
    entry = IdempotencyKey(
        key=key,
        response=json.dumps(response, default=str),
        created_at=now,
        expires_at=now + timedelta(hours=24),
    )
    db.add(entry)
