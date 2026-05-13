from __future__ import annotations

import hashlib
import json
from typing import Any

import redis.asyncio as redis

from apps.api.src.core.config import settings


class CatalogCache:
    def __init__(self) -> None:
        self._redis: redis.Redis | None = None

    async def _get_client(self) -> redis.Redis:
        if self._redis is None:
            self._redis = redis.from_url(
                settings.redis_cache_url, decode_responses=True
            )
        return self._redis

    def _build_key(self, store_slug: str, filters: dict[str, Any]) -> str:
        raw = json.dumps(filters, sort_keys=True, default=str)
        digest = hashlib.md5(raw.encode()).hexdigest()
        return f"catalog:{store_slug}:{digest}"

    async def get(self, store_slug: str, filters: dict[str, Any]) -> dict | None:
        try:
            r = await self._get_client()
            data = await r.get(self._build_key(store_slug, filters))
            return json.loads(data) if data else None
        except Exception:
            return None

    async def set(
        self, store_slug: str, filters: dict[str, Any], data: dict, ttl: int = 300
    ) -> None:
        try:
            r = await self._get_client()
            await r.setex(
                self._build_key(store_slug, filters),
                ttl,
                json.dumps(data, default=str),
            )
        except Exception:
            pass

    async def invalidate(self, store_slug: str) -> None:
        try:
            r = await self._get_client()
            pattern = f"catalog:{store_slug}:*"
            cursor = 0
            while True:
                cursor, keys = await r.scan(cursor, match=pattern, count=100)
                if keys:
                    await r.delete(*keys)
                if cursor == 0:
                    break
        except Exception:
            pass


catalog_cache = CatalogCache()
