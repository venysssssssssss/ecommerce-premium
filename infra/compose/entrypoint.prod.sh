#!/bin/bash
# ============================================================
# Production Entrypoint — FAST SHOPPING API
# ============================================================
# NEVER resets database. NEVER runs seed.
# Migration must be run separately (manual / CI / runbook).
set -e

echo "=== FAST SHOPPING API (Production) ==="
echo "Environment: ${ENVIRONMENT:-production}"

# --- Validate critical settings ---
python3 -c "
from apps.api.src.core.config import settings
from apps.api.src.core.production_checks import validate_production_settings
validate_production_settings(settings)
print('Settings validated.')
"

# --- Wait for PostgreSQL ---
echo "Waiting for PostgreSQL..."
until python3 -c "
import asyncio, asyncpg
async def check():
    try:
        c = await asyncpg.connect('postgresql://${POSTGRES_USER}:${POSTGRES_PASSWORD}@${POSTGRES_HOST:-postgres}:5432/${POSTGRES_DB}')
        await c.close()
    except Exception:
        exit(1)
asyncio.run(check())
" 2>/dev/null; do
    sleep 0.5
done
echo "PostgreSQL ready."

# --- Wait for Redis ---
echo "Waiting for Redis..."
until python3 -c "
import redis
r = redis.from_url('${REDIS_URL:-redis://redis:6379/0}')
r.ping()
" 2>/dev/null; do
    sleep 0.5
done
echo "Redis ready."

# --- Start API (no migrations — run separately) ---
echo "Starting API..."
exec uvicorn apps.api.src.main:app --host 0.0.0.0 --port 8000 --proxy-headers
