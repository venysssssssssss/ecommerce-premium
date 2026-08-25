from __future__ import annotations

import json

import pytest
from httpx import AsyncClient
from sqlalchemy import select

from apps.api.src.core.security import verify_email_verification_token
from apps.api.src.infrastructure.db.models import (
    Store,
    Subscription,
    Tenant,
    TenantMember,
    User,
)


@pytest.mark.asyncio
async def test_admin_registration_flow(
    async_client: AsyncClient,
    db_session,
    monkeypatch,
) -> None:
    # Ensure plans are seeded first
    from apps.api.src.domain.plans import ensure_default_plans
    await ensure_default_plans(db_session)
    await db_session.commit()

    # Track emails sent
    sent_emails = []

    async def mock_send(self, to, subject, body, metadata=None):
        sent_emails.append({"to": to, "subject": subject, "body": body})
        return True

    monkeypatch.setattr("apps.api.src.api.v1.auth.EmailChannel.send", mock_send)

    # 1. Test Weak Password
    payload_weak_pw = {
        "name": "Lojista Teste",
        "email": "lojista@teste.com",
        "password": "123",  # too short, no uppercase/lowercase/special
        "store_name": "Minha Loja",
    }
    resp = await async_client.post("/api/v1/auth/register-admin", json=payload_weak_pw)
    assert resp.status_code == 422
    assert "A senha deve ter pelo menos 8 caracteres" in resp.text

    # 2. Test Valid Registration
    payload_valid = {
        "name": "Lojista Teste",
        "email": "lojista@teste.com",
        "password": "StrongPassword123!",
        "store_name": "Minha Loja",
    }
    resp = await async_client.post("/api/v1/auth/register-admin", json=payload_valid)
    assert resp.status_code == 200
    data = resp.json()
    assert "access_token" in data
    assert "refresh_token" in data
    assert data["user"]["email"] == "lojista@teste.com"
    assert data["user"]["role"] == "owner"
    assert data["user"]["email_verified_at"] is None

    # Check database records
    user = (
        await db_session.execute(select(User).where(User.email == "lojista@teste.com"))
    ).scalar_one_or_none()
    assert user is not None
    assert user.is_admin is False
    assert user.is_platform_admin is False

    tenant = (
        await db_session.execute(select(Tenant).where(Tenant.name == "Minha Loja"))
    ).scalar_one_or_none()
    assert tenant is not None
    assert tenant.slug == "minha-loja"

    store = (
        await db_session.execute(select(Store).where(Store.tenant_id == tenant.id))
    ).scalar_one_or_none()
    assert store is not None
    assert store.name == "Minha Loja"
    assert store.slug == "minha-loja"
    store_settings = json.loads(store.settings)
    assert store_settings["theme"]["wordmark"] == "Minha Loja"

    member = (await db_session.execute(
        select(TenantMember).where(
            TenantMember.tenant_id == tenant.id, TenantMember.user_id == user.id
        )
    )).scalar_one_or_none()
    assert member is not None
    assert member.role == "owner"

    sub = (await db_session.execute(
        select(Subscription).where(Subscription.tenant_id == tenant.id)
    )).scalar_one_or_none()
    assert sub is not None
    assert sub.status == "trialing"

    # Verify welcome/verification email was sent
    assert len(sent_emails) == 1
    assert sent_emails[0]["to"] == "lojista@teste.com"
    assert "Confirme seu e-mail" in sent_emails[0]["subject"]

    # 3. Test Email Verification
    # Extract token from printed logs/token generator
    token = verify_email_verification_token(
        sent_emails[0]["body"].split("token=")[1].split("\n")[0].strip()
    )
    assert token == "lojista@teste.com"

    # Verify email endpoint
    verify_token = sent_emails[0]["body"].split("token=")[1].split("\n")[0].strip()
    resp_verify = await async_client.post("/api/v1/auth/verify-email", json={"token": verify_token})
    assert resp_verify.status_code == 200

    # User email_verified_at should be updated in DB
    await db_session.refresh(user)
    assert user.email_verified_at is not None

    # 4. Test Already Exists Email
    resp_exists = await async_client.post("/api/v1/auth/register-admin", json=payload_valid)
    assert resp_exists.status_code == 409
    assert "Este e-mail já está cadastrado" in resp_exists.text
