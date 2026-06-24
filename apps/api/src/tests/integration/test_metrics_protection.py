"""Sprint 08: /metrics is open in dev (no token) but bearer-protected when configured."""

from __future__ import annotations

import pytest

from apps.api.src.core.config import settings


@pytest.mark.asyncio
async def test_metrics_open_when_token_unset(async_client, monkeypatch):
    monkeypatch.setattr(settings, "metrics_token", "")
    r = await async_client.get("/metrics")
    assert r.status_code == 200


@pytest.mark.asyncio
async def test_metrics_requires_token_when_set(async_client, monkeypatch):
    monkeypatch.setattr(settings, "metrics_token", "secret-tok")

    assert (await async_client.get("/metrics")).status_code == 401
    assert (await async_client.get("/metrics?token=wrong")).status_code == 401

    ok_header = await async_client.get(
        "/metrics", headers={"Authorization": "Bearer secret-tok"}
    )
    assert ok_header.status_code == 200

    ok_query = await async_client.get("/metrics?token=secret-tok")
    assert ok_query.status_code == 200
