"""Expire SaaS trials whose 20-day window ended.

Usage:
    python -m apps.api.src.scripts.expire_trials
"""

from __future__ import annotations

import asyncio
from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from apps.api.src.core.config import settings
from apps.api.src.infrastructure.db.models import Subscription


async def expire_trials(session: AsyncSession) -> int:
    now = datetime.now(UTC)
    result = await session.execute(
        select(Subscription).where(
            Subscription.status == "trialing",
            Subscription.ends_at.is_not(None),
            Subscription.ends_at < now,
        )
    )
    subscriptions = result.scalars().all()
    for subscription in subscriptions:
        subscription.status = "past_due"
        subscription.auto_renew = False
    await session.commit()
    return len(subscriptions)


async def main() -> None:
    engine = create_async_engine(settings.database_url, echo=False)
    session_factory = async_sessionmaker(engine, expire_on_commit=False)
    async with session_factory() as session:
        count = await expire_trials(session)
    await engine.dispose()
    print(f"Expired trials: {count}")


if __name__ == "__main__":
    asyncio.run(main())
