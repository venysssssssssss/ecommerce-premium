from __future__ import annotations

import json
from collections.abc import AsyncGenerator
from uuid import uuid4

import pytest
from httpx import ASGITransport, AsyncClient

from apps.api.src.api.v1.public import storefront
from apps.api.src.core.database import get_db
from apps.api.src.infrastructure.db.models import Store
from apps.api.src.main import app


class _Result:
    def __init__(self, value: Store | None) -> None:
        self._value = value

    def scalar_one_or_none(self) -> Store | None:
        return self._value


class _Session:
    def __init__(self, store: Store | None) -> None:
        self.store = store
        self.execute_calls = 0

    async def execute(self, query: object) -> _Result:
        self.execute_calls += 1
        query_str = str(query)
        if "Subscription" in query_str or "subscriptions" in query_str:
            return _Result(None)
        return _Result(self.store)


class _Cache:
    def __init__(self) -> None:
        self.values: dict[str, dict] = {}
        self.set_calls: list[tuple[str, dict, int]] = []

    async def get(self, store_slug: str) -> dict | None:
        return self.values.get(store_slug)

    async def set(self, store_slug: str, data: dict, ttl: int = 60) -> None:
        self.values[store_slug] = data
        self.set_calls.append((store_slug, data, ttl))


def _store(settings: dict, *, active: bool = True) -> Store:
    return Store(
        id=uuid4(),
        tenant_id=uuid4(),
        name="Demo Store",
        slug="demo",
        domain="demo.local",
        currency="BRL",
        timezone="America/Sao_Paulo",
        settings=json.dumps(settings),
        is_active=active,
    )


@pytest.mark.asyncio
async def test_public_storefront_config_returns_settings_and_caches(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    store = _store(
        {
            "theme": {
                "template": "hangar",
                "tokens": {
                    "paper": "#0F0F11",
                    "paper_2": "#17171A",
                    "card": "#202024",
                    "ink": "#E8E5DE",
                    "ink_2": "#B8B2A8",
                    "mute": "#7C7468",
                    "accent": "#C56A3A",
                    "accent_soft": "#F2D7C7",
                    "accent_ink": "#0F0F11",
                    "alert": "#F59E0B",
                    "radius": 18,
                    "paper_chroma": 0.04,
                },
                "fonts": {
                    "display": "Space Grotesk",
                    "body": "Space Grotesk",
                    "mono": "IBM Plex Mono",
                },
                "wordmark": "Demo Store",
                "voice": "comercial",
            },
            "merch": {
                "featured_categories": ["celulares"],
                "proof_module": "battery",
                "urgency_rule": "stock",
                "payment_priority": ["pix", "card", "boleto"],
                "whatsapp": {"enabled": True, "number": "+5511999999999"},
            },
        }
    )
    session = _Session(store)
    cache = _Cache()

    async def override_db() -> AsyncGenerator[_Session, None]:
        yield session

    monkeypatch.setattr(storefront, "store_config_cache", cache)
    app.dependency_overrides[get_db] = override_db
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            first = await client.get("/api/v1/public/storefront/config?store=demo")
            second = await client.get("/api/v1/public/storefront/config?store=demo")
    finally:
        app.dependency_overrides.clear()

    assert first.status_code == 200
    assert second.status_code == 200
    body = first.json()
    assert body["store"] == {
        "name": "Demo Store",
        "slug": "demo",
        "currency": "BRL",
        "timezone": "America/Sao_Paulo",
        "subscription_status": "none",
        "subscription_ends_at": None,
    }
    assert body["theme"]["template"] == "hangar"
    assert body["merch"]["payment_priority"] == ["pix", "card", "boleto"]
    assert session.execute_calls == 2
    assert cache.set_calls[0][0] == "demo"
    assert cache.set_calls[0][2] == 60


@pytest.mark.asyncio
async def test_public_storefront_config_returns_404_for_inactive_store() -> None:
    session = _Session(None)

    async def override_db() -> AsyncGenerator[_Session, None]:
        yield session

    app.dependency_overrides[get_db] = override_db
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            response = await client.get("/api/v1/public/storefront/config?store=missing")
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 404
