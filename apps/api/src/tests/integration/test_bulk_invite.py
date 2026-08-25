"""Sprint 04: bulk user invite from CSV (partial success, per-row errors)."""

from __future__ import annotations

from uuid import uuid4

import pytest
from sqlalchemy import select

from apps.api.src.api.v1.admin import users as users_mod
from apps.api.src.api.v1.admin.users import BulkInviteBody, bulk_invite_users
from apps.api.src.infrastructure.db.models import InviteToken, Store, User


@pytest.mark.asyncio
async def test_bulk_invite_csv(db_session, test_store, monkeypatch):
    async def _noop(*args, **kwargs):
        return None

    monkeypatch.setattr(users_mod, "_send_invite_email", _noop)

    store = (
        await db_session.execute(select(Store).where(Store.slug == test_store))
    ).scalar_one()
    inviter = User(
        id=uuid4(),
        name="Owner",
        email=f"owner-{uuid4().hex}@t.com",
        hashed_password="x",
        role="owner",
        is_platform_admin=True,
        is_active=True,
    )
    db_session.add(inviter)
    await db_session.flush()

    csv = (
        "email,role,name\n"
        "a@x.com,support,A\n"
        "b@x.com,manager,B\n"
        "a@x.com,support,Dup\n"  # in-file duplicate -> error
        ",support,NoEmail\n"  # missing email -> error
    )
    res = await bulk_invite_users(
        BulkInviteBody(csv=csv), db=db_session, store=store, current_user=inviter
    )
    data = res["data"]

    assert data["invited"] == 2, data
    assert any("duplicado" in e for e in data["errors"]), data
    assert any("obrigat" in e for e in data["errors"]), data

    rows = (
        await db_session.execute(
            select(InviteToken).where(InviteToken.email.in_(["a@x.com", "b@x.com"]))
        )
    ).scalars().all()
    assert len(rows) == 2
