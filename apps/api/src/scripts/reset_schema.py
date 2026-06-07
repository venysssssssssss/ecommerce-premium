"""Reset development database schema before deterministic seed runs."""

from __future__ import annotations

import asyncio

from apps.api.src.core.config import settings
from sqlalchemy import text
from sqlalchemy.ext.asyncio import create_async_engine


async def reset_schema() -> None:
    engine = create_async_engine(settings.database_url, isolation_level="AUTOCOMMIT")
    try:
        async with engine.begin() as conn:
            current_schema = (await conn.execute(text("SELECT current_schema()"))).scalar_one()
            schemas = {"public", current_schema}
            for schema in sorted(s for s in schemas if s):
                await conn.execute(text(f'DROP SCHEMA IF EXISTS "{schema}" CASCADE'))
                await conn.execute(text(f'CREATE SCHEMA "{schema}"'))
                await conn.execute(text(f'GRANT ALL ON SCHEMA "{schema}" TO PUBLIC'))
    finally:
        await engine.dispose()


if __name__ == "__main__":
    asyncio.run(reset_schema())
