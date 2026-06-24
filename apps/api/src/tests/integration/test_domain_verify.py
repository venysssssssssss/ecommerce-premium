"""Sprint 04: custom domain set + TXT verification."""

from __future__ import annotations

import pytest
from sqlalchemy import select

from apps.api.src.api.v1.admin.settings import DomainSet, set_domain, verify_domain
from apps.api.src.infrastructure.db.models import Store


class _FakeTxt:
    def __init__(self, value: str) -> None:
        self.strings = [value.encode()]


@pytest.mark.asyncio
async def test_domain_set_and_verify(db_session, test_store, monkeypatch):
    store = (
        await db_session.execute(select(Store).where(Store.slug == test_store))
    ).scalar_one()

    res = await set_domain(DomainSet(domain="https://Loja.com/"), db=db_session, store=store)
    data = res["data"]
    assert data["domain"] == "loja.com"
    assert data["verified"] is False
    token = data["txt_record"]["value"]
    assert token

    import dns.resolver

    def _raise(*a, **k):
        raise dns.resolver.NXDOMAIN()

    monkeypatch.setattr(dns.resolver, "resolve", _raise)
    r1 = await verify_domain(db=db_session, store=store)
    assert r1["data"]["verified"] is False

    def _ok(name, rtype):
        return [_FakeTxt(f"prefix {token}")]

    monkeypatch.setattr(dns.resolver, "resolve", _ok)
    r2 = await verify_domain(db=db_session, store=store)
    assert r2["data"]["verified"] is True

    refreshed = (
        await db_session.execute(select(Store).where(Store.id == store.id))
    ).scalar_one()
    assert refreshed.domain_verified is True
