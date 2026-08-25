from __future__ import annotations

import json
from collections.abc import AsyncGenerator
from uuid import uuid4

import pytest
from httpx import ASGITransport, AsyncClient

from apps.api.src.api.v1.admin import stores
from apps.api.src.api.v1.dependencies.auth import get_current_store, get_current_user
from apps.api.src.core.database import get_db
from apps.api.src.infrastructure.db.models import Store, User
from apps.api.src.main import app


class _Session:
    def __init__(self, store: Store) -> None:
        self.store = store
        self.commits = 0

    async def execute(self, _query: object) -> object:
        session = self

        class _Result:
            def scalar_one_or_none(self) -> Store:
                return session.store

        return _Result()

    async def commit(self) -> None:
        self.commits += 1

    async def refresh(self, _obj: object) -> None:
        return None


class _Cache:
    def __init__(self) -> None:
        self.invalidated: list[str] = []

    async def invalidate(self, store_slug: str) -> None:
        self.invalidated.append(store_slug)


def _store() -> Store:
    return Store(
        id=uuid4(),
        tenant_id=uuid4(),
        name="Demo Store",
        slug="demo",
        domain="demo.local",
        currency="BRL",
        timezone="America/Sao_Paulo",
        settings="{}",
        is_active=True,
    )


def _admin_user() -> User:
    return User(
        id=uuid4(),
        name="Admin",
        email="admin@example.com",
        hashed_password="x",
        is_platform_admin=True,
        role="owner",
    )


@pytest.mark.asyncio
async def test_patch_store_settings_validates_persists_and_invalidates_cache(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    store = _store()
    session = _Session(store)
    cache = _Cache()

    async def override_db() -> AsyncGenerator[_Session, None]:
        yield session

    async def override_user() -> User:
        return _admin_user()

    async def override_store() -> Store:
        return store

    app.dependency_overrides[get_db] = override_db
    app.dependency_overrides[get_current_user] = override_user
    app.dependency_overrides[get_current_store] = override_store
    monkeypatch.setattr(stores, "store_config_cache", cache)
    payload = {
        "theme": {
            "template": "obra",
            "tokens": {
                "paper": "#F2EFE8",
                "paper_2": "#E8E0D2",
                "card": "#FFFFFF",
                "ink": "#0B0B0B",
                "ink_2": "#34302A",
                "mute": "#777063",
                "accent": "#F5C400",
                "accent_soft": "#FFF3B0",
                "accent_ink": "#0B0B0B",
                "alert": "#DC2626",
                "radius": 6,
                "paper_chroma": 0.03,
            },
            "fonts": {
                "display": "Anton",
                "body": "IBM Plex Sans",
                "mono": "IBM Plex Mono",
            },
            "wordmark": "Casa Quinta",
            "voice": "industrial",
        },
        "merch": {
            "featured_categories": ["tintas"],
            "proof_module": "material",
            "urgency_rule": "pickup",
            "payment_priority": ["pix", "boleto", "card"],
            "whatsapp": {"enabled": False, "number": ""},
        },
    }

    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            response = await client.patch(
                f"/api/v1/admin/stores/{store.id}/settings",
                json=payload,
                headers={"X-Store-Slug": store.slug},
            )
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 200
    assert session.commits == 1
    assert cache.invalidated == ["demo"]
    saved = json.loads(store.settings)
    assert saved["theme"]["template"] == "obra"
    assert saved["merch"]["proof_module"] == "material"


@pytest.mark.asyncio
async def test_patch_store_settings_rejects_invalid_theme_payload() -> None:
    store = _store()
    session = _Session(store)

    async def override_db() -> AsyncGenerator[_Session, None]:
        yield session

    async def override_user() -> User:
        return _admin_user()

    async def override_store() -> Store:
        return store

    app.dependency_overrides[get_db] = override_db
    app.dependency_overrides[get_current_user] = override_user
    app.dependency_overrides[get_current_store] = override_store
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            response = await client.patch(
                f"/api/v1/admin/stores/{store.id}/settings",
                json={"theme": {"template": "unknown"}, "merch": {}},
                headers={"X-Store-Slug": store.slug},
            )
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 422


@pytest.mark.asyncio
async def test_patch_store_settings_requires_auth() -> None:
    store = _store()
    session = _Session(store)

    async def override_db() -> AsyncGenerator[_Session, None]:
        yield session

    async def override_store() -> Store:
        return store

    app.dependency_overrides[get_db] = override_db
    app.dependency_overrides[get_current_store] = override_store
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            response = await client.patch(
                f"/api/v1/admin/stores/{store.id}/settings",
                json={"theme": {"template": "hangar"}, "merch": {}},
                headers={"X-Store-Slug": store.slug},
            )
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 401
