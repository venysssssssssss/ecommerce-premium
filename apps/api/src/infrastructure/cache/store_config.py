from __future__ import annotations

import json

import redis.asyncio as redis

from apps.api.src.core.config import settings


class StoreConfigCache:
    def __init__(self) -> None:
        self._redis: redis.Redis | None = None

    async def _get_client(self) -> redis.Redis:
        if self._redis is None:
            self._redis = redis.from_url(settings.redis_cache_url, decode_responses=True)
        return self._redis

    def _build_key(self, store_slug: str) -> str:
        return f"store:config:{store_slug}"

    async def get(self, store_slug: str) -> dict | None:
        try:
            client = await self._get_client()
            data = await client.get(self._build_key(store_slug))
            return json.loads(data) if data else None
        except Exception:
            return None

    async def set(self, store_slug: str, data: dict, ttl: int = 60) -> None:
        try:
            client = await self._get_client()
            await client.setex(self._build_key(store_slug), ttl, json.dumps(data, default=str))
        except Exception:
            pass

    async def invalidate(self, store_slug: str) -> None:
        try:
            client = await self._get_client()
            await client.delete(self._build_key(store_slug))
        except Exception:
            pass


store_config_cache = StoreConfigCache()
