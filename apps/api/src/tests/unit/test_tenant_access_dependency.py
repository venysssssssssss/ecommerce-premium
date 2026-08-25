from __future__ import annotations

from types import SimpleNamespace
from uuid import uuid4

import pytest
from fastapi import HTTPException

from apps.api.src.api.v1.dependencies.tenant import require_store_access


class _Result:
    def __init__(self, value=None):
        self.value = value

    def scalar_one_or_none(self):
        return self.value


class _DB:
    def __init__(self, member=None):
        self.member = member
        self.calls = 0

    async def execute(self, _stmt):
        self.calls += 1
        return _Result(self.member)


@pytest.mark.asyncio
async def test_legacy_is_admin_does_not_bypass_store_membership() -> None:
    user = SimpleNamespace(id=uuid4(), is_admin=True, is_platform_admin=False)
    store = SimpleNamespace(id=uuid4(), tenant_id=uuid4())
    db = _DB(member=None)

    with pytest.raises(HTTPException) as exc:
        await require_store_access(current_user=user, current_store=store, db=db)

    assert exc.value.status_code == 403
    assert db.calls == 1


@pytest.mark.asyncio
async def test_platform_admin_bypasses_store_membership() -> None:
    user = SimpleNamespace(id=uuid4(), is_admin=False, is_platform_admin=True)
    store = SimpleNamespace(id=uuid4(), tenant_id=uuid4())
    db = _DB(member=None)

    assert await require_store_access(current_user=user, current_store=store, db=db) is store
    assert db.calls == 0
