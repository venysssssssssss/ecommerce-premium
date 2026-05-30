from __future__ import annotations

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from apps.api.src.api.v1.auth import _reset_tokens
from apps.api.src.core.security import verify_token
from apps.api.src.infrastructure.db.models import User, Tenant, Store, TenantMember
from apps.api.src.main import app
from uuid import uuid4
import bcrypt


@pytest.mark.asyncio
async def test_forgot_password_and_reset_password_flow(db_session: AsyncSession) -> None:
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

        # Find the token in reset tokens
        found_token = None
        for token, val in _reset_tokens.items():
            if val["user_id"] == str(user_id):
                found_token = token
                break

        assert found_token is not None

        # 4. Reset the password
        resp_reset = await client.post(
            "/api/v1/auth/reset-password",
            json={"token": found_token, "password": "NewSecretPassword123!"}
        )
        assert resp_reset.status_code == 200
        assert "sucesso" in resp_reset.json()["message"]

        # 5. Check database has updated password
        # Re-fetch user from DB
        await db_session.refresh(user)
        assert bcrypt.checkpw("NewSecretPassword123!".encode(), user.hashed_password.encode())
