"""Redis-backed caching layer for admin endpoints.

Provides typed cache helpers for:
- Dashboard KPIs (TTL 30s)
- Category tree (TTL 300s)
- Plans list (TTL 3600s)

Usage:
    from apps.api.src.infrastructure.cache.admin_cache import admin_cache

    cached = await admin_cache.get_dashboard(store.id)
    if cached:
        return cached

    result = await compute_dashboard()
    await admin_cache.set_dashboard(store.id, result)
    return result
"""

from __future__ import annotations

import json
from typing import Any

import redis.asyncio as redis

from apps.api.src.core.config import settings

# TTLs (seconds)
TTL_DASHBOARD = 30
TTL_CATEGORY_TREE = 300
TTL_PLANS = 3600


class AdminCache:
    def __init__(self) -> None:
        self._redis: redis.Redis | None = None

    async def _get_client(self) -> redis.Redis:
        if self._redis is None:
            self._redis = redis.from_url(settings.redis_cache_url, decode_responses=True)
        return self._redis

    # ── Key builders ──────────────────────────────────────────────────

    def _dashboard_key(self, store_id: str, scope: str | None = None) -> str:
        suffix = f":{scope}" if scope else ""
        return f"admin:dashboard:{store_id}{suffix}"

    def _category_tree_key(self, store_id: str) -> str:
        return f"admin:category_tree:{store_id}"

    def _plans_key(self) -> str:
        return "admin:plans:active"

    # ── Generic helpers ───────────────────────────────────────────────

    async def _get(self, key: str) -> dict | None:
        try:
            r = await self._get_client()
            data = await r.get(key)
            return json.loads(data) if data else None
        except Exception:
            return None

    async def _set(self, key: str, data: Any, ttl: int) -> None:
        try:
            r = await self._get_client()
            await r.setex(key, ttl, json.dumps(data, default=str))
        except Exception:
            pass

    async def invalidate(self, key: str) -> None:
        try:
            r = await self._get_client()
            await r.delete(key)
        except Exception:
            pass

    # ── Dashboard KPIs ────────────────────────────────────────────────

    async def get_dashboard(self, store_id: str, scope: str | None = None) -> dict | None:
        return await self._get(self._dashboard_key(store_id, scope))

    async def set_dashboard(self, store_id: str, data: dict, scope: str | None = None) -> None:
        await self._set(self._dashboard_key(store_id, scope), data, TTL_DASHBOARD)

    async def invalidate_dashboard(self, store_id: str) -> None:
        try:
            r = await self._get_client()
            prefix = self._dashboard_key(store_id)
            batch: list[str] = []
            async for key in r.scan_iter(match=f"{prefix}*"):
                batch.append(key)
                if len(batch) >= 50:
                    await r.delete(*batch)
                    batch.clear()
            if batch:
                await r.delete(*batch)
        except Exception:
            pass

    # ── Category tree ─────────────────────────────────────────────────

    async def get_category_tree(self, store_id: str) -> dict | None:
        return await self._get(self._category_tree_key(store_id))

    async def set_category_tree(self, store_id: str, data: dict) -> None:
        await self._set(self._category_tree_key(store_id), data, TTL_CATEGORY_TREE)

    async def invalidate_category_tree(self, store_id: str) -> None:
        await self.invalidate(self._category_tree_key(store_id))

    # ── Plans ─────────────────────────────────────────────────────────

    async def get_plans(self) -> dict | None:
        return await self._get(self._plans_key())

    async def set_plans(self, data: dict) -> None:
        await self._set(self._plans_key(), data, TTL_PLANS)

    async def invalidate_plans(self) -> None:
        await self.invalidate(self._plans_key())


admin_cache = AdminCache()
