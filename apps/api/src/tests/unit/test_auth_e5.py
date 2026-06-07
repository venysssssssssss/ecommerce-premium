"""E5 unit tests — magic-link tokens, OAuth state, single-use guard, providers.

Redis is forced down so auth_store uses its in-memory fallback (no infra needed).
"""

from __future__ import annotations

import pytest

from apps.api.src.core import auth_store, oauth
from apps.api.src.core.security import create_magic_token, verify_magic_token


@pytest.fixture
def force_memory(monkeypatch: pytest.MonkeyPatch) -> None:
    async def _boom() -> None:
        raise RuntimeError("redis down")

    monkeypatch.setattr(auth_store, "_get_client", _boom)
    auth_store._mem_state.clear()
    auth_store._mem_magic.clear()


# ── Magic-link signed tokens ──────────────────────────────────────


def test_magic_token_roundtrip() -> None:
    token = create_magic_token("User@Example.com ", ttl_seconds=900)
    claims = verify_magic_token(token)
    assert claims["sub"] == "user@example.com"
    assert claims["type"] == "magic"
    assert claims["jti"]


def test_verify_magic_rejects_non_magic() -> None:
    from apps.api.src.core.security import create_access_token

    access = create_access_token(subject="abc")
    with pytest.raises(ValueError):
        verify_magic_token(access)


# ── OAuth CSRF state (single-use) ─────────────────────────────────


@pytest.mark.asyncio
async def test_oauth_state_store_and_consume(force_memory: None) -> None:
    await auth_store.store_oauth_state("st-1", "google:storefront")
    assert await auth_store.consume_oauth_state("st-1") == "google:storefront"
    # second consume returns None (single-use)
    assert await auth_store.consume_oauth_state("st-1") is None


@pytest.mark.asyncio
async def test_oauth_state_unknown(force_memory: None) -> None:
    assert await auth_store.consume_oauth_state("missing") is None


# ── Magic single-use guard ────────────────────────────────────────


@pytest.mark.asyncio
async def test_mark_magic_used_is_single_use(force_memory: None) -> None:
    assert await auth_store.mark_magic_used("jti-x", ttl_seconds=60) is True
    assert await auth_store.mark_magic_used("jti-x", ttl_seconds=60) is False


# ── Providers ─────────────────────────────────────────────────────


def test_providers_unconfigured_by_default() -> None:
    assert oauth.provider_configured("google") is False
    assert oauth.provider_configured("apple") is False
    assert oauth.provider_configured("facebook") is False


def test_google_authorize_url_shape() -> None:
    url = oauth.google_authorize_url("STATE123")
    assert url.startswith("https://accounts.google.com/o/oauth2/v2/auth?")
    assert "state=STATE123" in url
    assert "scope=openid+email+profile" in url
