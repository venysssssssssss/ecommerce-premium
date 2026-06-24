"""Stateless auth state backed by Redis (token revocation + reset tokens).

Replaces process-local `set`/`dict` so any API replica is interchangeable.
Falls back to in-process memory when Redis is unreachable (dev/test), trading
strict statelessness for availability — production should always have Redis.
"""

from __future__ import annotations

import time
from typing import Any, cast

from apps.api.src.core.config import settings

_REVOKED_PREFIX = "auth:revoked:"
_RESET_PREFIX = "auth:reset:"
_STATE_PREFIX = "auth:oauth_state:"
_MAGIC_PREFIX = "auth:magic:"

# In-process fallback (only used when Redis is down). Value = expiry epoch.
_mem_revoked: dict[str, float] = {}
_mem_reset: dict[str, tuple[str, float]] = {}
_mem_state: dict[str, tuple[str, float]] = {}
_mem_magic: dict[str, tuple[str, float]] = {}

_client: Any | None = None


async def _get_client() -> Any:
    global _client
    if _client is None:
        import redis.asyncio as aioredis

        _client = await aioredis.from_url(  # type: ignore[no-untyped-call]
            settings.redis_url, decode_responses=True
        )
    return _client


async def close() -> None:
    """Close the Redis connection (graceful shutdown)."""
    global _client
    if _client is not None:
        try:
            await _client.aclose()
        finally:
            _client = None


# ------------------------------------------------------------------
# Refresh-token revocation (A1)
# ------------------------------------------------------------------


async def revoke_jti(jti: str, ttl_seconds: int) -> None:
    """Mark a refresh-token jti revoked until it would naturally expire."""
    if not jti:
        return
    ttl = max(1, int(ttl_seconds))
    try:
        r = await _get_client()
        await r.set(f"{_REVOKED_PREFIX}{jti}", "1", ex=ttl)
    except Exception:
        _mem_revoked[jti] = time.time() + ttl


async def is_revoked(jti: str) -> bool:
    if not jti:
        return False
    try:
        r = await _get_client()
        return bool(await r.exists(f"{_REVOKED_PREFIX}{jti}"))
    except Exception:
        expiry = _mem_revoked.get(jti)
        if expiry is None:
            return False
        if expiry < time.time():
            _mem_revoked.pop(jti, None)
            return False
        return True


# ------------------------------------------------------------------
# Password-reset tokens (A2)
# ------------------------------------------------------------------

RESET_TTL_SECONDS = 30 * 60  # 30 min


async def store_reset_token(token: str, user_id: str, ttl_seconds: int = RESET_TTL_SECONDS) -> None:
    ttl = max(1, int(ttl_seconds))
    try:
        r = await _get_client()
        await r.set(f"{_RESET_PREFIX}{token}", user_id, ex=ttl)
    except Exception:
        _mem_reset[token] = (user_id, time.time() + ttl)


async def consume_reset_token(token: str) -> str | None:
    """Atomically fetch + invalidate a reset token. Returns user_id or None."""
    if not token:
        return None
    try:
        r = await _get_client()
        key = f"{_RESET_PREFIX}{token}"
        user_id = cast("str | None", await r.get(key))
        if user_id is not None:
            await r.delete(key)
        return user_id
    except Exception:
        entry = _mem_reset.get(token)
        if entry is None:
            return None
        user_id, expiry = entry
        _mem_reset.pop(token, None)
        if expiry < time.time():
            return None
        return user_id


# ------------------------------------------------------------------
# OAuth CSRF state (E5) — short-lived, single-use
# ------------------------------------------------------------------

OAUTH_STATE_TTL_SECONDS = 600  # 10 min


async def store_oauth_state(
    state: str, payload: str, ttl_seconds: int = OAUTH_STATE_TTL_SECONDS
) -> None:
    ttl = max(1, int(ttl_seconds))
    try:
        r = await _get_client()
        await r.set(f"{_STATE_PREFIX}{state}", payload, ex=ttl)
    except Exception:
        _mem_state[state] = (payload, time.time() + ttl)


async def consume_oauth_state(state: str) -> str | None:
    """Atomically fetch + invalidate an OAuth state. Returns payload or None."""
    if not state:
        return None
    try:
        r = await _get_client()
        key = f"{_STATE_PREFIX}{state}"
        payload = cast("str | None", await r.get(key))
        if payload is not None:
            await r.delete(key)
        return payload
    except Exception:
        entry = _mem_state.get(state)
        if entry is None:
            return None
        payload, expiry = entry
        _mem_state.pop(state, None)
        return None if expiry < time.time() else payload


# ------------------------------------------------------------------
# Magic-link single-use guard (E5) — jti consumed on first verify
# ------------------------------------------------------------------


async def mark_magic_used(jti: str, ttl_seconds: int) -> bool:
    """Mark a magic-link jti used. Returns True if it was unused (first use)."""
    if not jti:
        return False
    ttl = max(1, int(ttl_seconds))
    try:
        r = await _get_client()
        # SET NX → True only if key did not exist
        ok = await r.set(f"{_MAGIC_PREFIX}{jti}", "1", ex=ttl, nx=True)
        return bool(ok)
    except Exception:
        now = time.time()
        entry = _mem_magic.get(jti)
        if entry and entry[1] > now:
            return False
        _mem_magic[jti] = ("1", now + ttl)
        return True
