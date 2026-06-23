#!/bin/bash
# ============================================================
# Development Entrypoint — FAST SHOPPING API
# ============================================================
# Safe dev workflow:
#   RESET_DB=true  → drop_all + recreate + migration + seed (fresh start)
#   RESET_DB=false → migration only + start (preserve data)
#   default         → migration only + start
set -e

DB="postgresql+asyncpg://${POSTGRES_USER:-fastshopping}:${POSTGRES_PASSWORD:-fastshopping_secret_2026}@postgres:5432/${POSTGRES_DB:-fastshopping}"

echo "=== FAST SHOPPING API (Development) ==="

# --- Wait for PostgreSQL ---
echo "Waiting for PostgreSQL..."
until python3 -c "
import asyncio, asyncpg
async def check():
    try:
        c = await asyncpg.connect('postgresql://${POSTGRES_USER:-fastshopping}:${POSTGRES_PASSWORD:-fastshopping_secret_2026}@postgres:5432/${POSTGRES_DB:-fastshopping}')
        await c.close()
    except Exception:
        exit(1)
asyncio.run(check())
" 2>/dev/null; do
    sleep 0.5
done
echo "PostgreSQL ready."

if [ "${RESET_DB}" = "true" ]; then
    echo "RESET_DB=true — dropping and recreating schema..."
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
else
    echo "Running migrations (if any)..."
    cd /app/apps/api && DATABASE_URL="${DB}" alembic upgrade head
    cd /app
fi

echo "Starting API..."
exec uvicorn apps.api.src.main:app --host 0.0.0.0 --port 8000 --reload
