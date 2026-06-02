from __future__ import annotations

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from apps.api.src.core.security import verify_token
from apps.api.src.infrastructure.db.models import User, Tenant, Store, TenantMember
from apps.api.src.main import app
from uuid import uuid4
import bcrypt


@pytest.mark.asyncio
async def test_forgot_password_and_reset_password_flow(
    db_session: AsyncSession, monkeypatch: pytest.MonkeyPatch
) -> None:
    # Pin the reset token so the test is independent of where auth_store persists
    # it (Redis vs in-memory fallback) — the token is otherwise only emailed.
    fixed_token = "fixed-test-reset-token-abc123"
    monkeypatch.setattr(
        "apps.api.src.api.v1.auth.secrets.token_urlsafe", lambda _n: fixed_token
    )
    # 1. Create a user
    user_id = uuid4()
    hashed_password = bcrypt.hashpw("OriginalPassword123!".encode(), bcrypt.gensalt()).decode()
    user = User(
        id=user_id,
        name="John Doe",
        email="john.doe@example.com",
        hashed_password=hashed_password,
        role="customer",
        is_admin=False,
        is_active=True,
    )
    db_session.add(user)
    
    # 2. Create tenant & store & membership for user to verify resolving store works
    tenant = Tenant(
        id=uuid4(),
        name="Alpha Corp",
        slug="alpha-corp",
    )
    db_session.add(tenant)
    await db_session.flush()

    store = Store(
        id=uuid4(),
        name="Alpha Store",
        slug="alpha-store",
        tenant_id=tenant.id,
        is_active=True,
    )
    db_session.add(store)
    
    member = TenantMember(
        id=uuid4(),
        tenant_id=tenant.id,
        user_id=user_id,
        role="manager",
    )
    db_session.add(member)
    
    await db_session.commit()

    # 3. Call forgot-password endpoint
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        resp = await client.post("/api/v1/auth/forgot-password", json={"email": "john.doe@example.com"})
        assert resp.status_code == 200
        assert "recuperação" in resp.json()["message"]

        # 4. Reset the password using the pinned token
        resp_reset = await client.post(
            "/api/v1/auth/reset-password",
            json={"token": fixed_token, "password": "NewSecretPassword123!"}
        )
        assert resp_reset.status_code == 200
        assert "sucesso" in resp_reset.json()["message"]

        # 5. Check database has updated password
        # Re-fetch user from DB
        await db_session.refresh(user)
        assert bcrypt.checkpw("NewSecretPassword123!".encode(), user.hashed_password.encode())
