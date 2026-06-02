from __future__ import annotations

import pytest

from apps.api.src.core import auth_store


@pytest.fixture
def force_memory(monkeypatch: pytest.MonkeyPatch) -> None:
    """Make every Redis call fail so auth_store exercises its memory fallback."""

    async def _boom() -> None:
        raise RuntimeError("redis down")

    monkeypatch.setattr(auth_store, "_get_client", _boom)
    auth_store._mem_revoked.clear()
    auth_store._mem_reset.clear()


@pytest.mark.asyncio
async def test_revoke_and_check_jti(force_memory: None) -> None:
    assert await auth_store.is_revoked("jti-1") is False
    await auth_store.revoke_jti("jti-1", ttl_seconds=60)
    assert await auth_store.is_revoked("jti-1") is True


@pytest.mark.asyncio
async def test_revoke_empty_jti_is_noop(force_memory: None) -> None:
    await auth_store.revoke_jti("", ttl_seconds=60)
    assert await auth_store.is_revoked("") is False


@pytest.mark.asyncio
async def test_expired_revocation_is_not_revoked(force_memory: None) -> None:
    await auth_store.revoke_jti("jti-exp", ttl_seconds=-1)  # already expired (floored to 1s past)
    auth_store._mem_revoked["jti-exp"] = 0.0  # force past expiry
    assert await auth_store.is_revoked("jti-exp") is False


@pytest.mark.asyncio
async def test_reset_token_store_and_consume(force_memory: None) -> None:
    await auth_store.store_reset_token("tok-1", "user-99", ttl_seconds=60)
    assert await auth_store.consume_reset_token("tok-1") == "user-99"
    # single-use: second consume returns None
    assert await auth_store.consume_reset_token("tok-1") is None


@pytest.mark.asyncio
async def test_consume_unknown_token(force_memory: None) -> None:
    assert await auth_store.consume_reset_token("nope") is None
    assert await auth_store.consume_reset_token("") is None
