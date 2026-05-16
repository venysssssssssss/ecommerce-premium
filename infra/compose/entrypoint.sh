#!/bin/bash
set -e

DB="postgresql+asyncpg://${POSTGRES_USER:-thuram}:${POSTGRES_PASSWORD:-thuram_secret_2026}@postgres:5432/${POSTGRES_DB:-thuram_cell}"

echo "Waiting for PostgreSQL..."
until python3 -c "
import asyncio, asyncpg
async def check():
    try:
        c = await asyncpg.connect('postgresql://${POSTGRES_USER:-thuram}:${POSTGRES_PASSWORD:-thuram_secret_2026}@postgres:5432/${POSTGRES_DB:-thuram_cell}')
        await c.close()
    except Exception:
        exit(1)
asyncio.run(check())
" 2>/dev/null; do
    sleep 0.5
done
echo "PostgreSQL ready."

echo "Resetting schema..."
python3 -c "
import asyncio
from sqlalchemy.ext.asyncio import create_async_engine
from sqlalchemy import text
from apps.api.src.infrastructure.db.models import Base
async def main():
    e = create_async_engine('${DB}')
    async with e.begin() as c:
        await c.run_sync(Base.metadata.drop_all)
        await c.execute(text('DROP TABLE IF EXISTS alembic_version'))
    await e.dispose()
asyncio.run(main())
"

echo "Running migrations..."
cd /app/apps/api && DATABASE_URL="${DB}" alembic upgrade head
cd /app

echo "Seeding..."
DATABASE_URL="${DB}" REDIS_URL="${REDIS_URL:-redis://redis:6379/0}" python3 apps/api/src/scripts/seed.py 2>&1 || echo "Seed warning (may already exist)"

echo "Starting API..."
exec uvicorn apps.api.src.main:app --host 0.0.0.0 --port 8000
