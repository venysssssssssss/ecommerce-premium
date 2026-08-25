from __future__ import annotations

import hashlib
import json
import random
import re
import secrets
from copy import deepcopy
from datetime import UTC, datetime
from uuid import UUID, uuid4

import bcrypt
from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import RedirectResponse
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from apps.api.src.api.v1.dependencies.auth import get_current_store, require_auth
from apps.api.src.api.v1.dependencies.tenant import get_tenant_member
from apps.api.src.core import auth_store, oauth
from apps.api.src.core.config import settings
from apps.api.src.core.database import get_db
from apps.api.src.core.error_messages import error_response
from apps.api.src.core.security import (
    create_access_token,
    create_email_verification_token,
    create_magic_token,
    create_refresh_token,
    is_staff_role,
    rate_limiter,
    verify_email_verification_token,
    verify_magic_token,
    verify_token,
)
from apps.api.src.domain.customers.consent import upsert_whatsapp_consent
from apps.api.src.domain.notifications.channels import EmailChannel
from apps.api.src.infrastructure.db.models import (
    AuditLog,
    InviteToken,
    OAuthAccount,
    Store,
    Tenant,
    TenantMember,
    User,
)

router = APIRouter()


class LoginRequest(BaseModel):
    email: str
    password: str
    # "admin" (default) enforces the staff-only gate; "storefront" allows any
    # active user (customers shop). The issued token role is always the user's
    # effective role, so this grants no extra privilege — it only stops blocking
    # customers on the storefront surface.
    scope: str = "admin"


class UserResponse(BaseModel):
    id: str
    name: str
    email: str
    role: str
    is_admin: bool
    is_active: bool
    email_verified_at: datetime | None = None


class LoginResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    user: UserResponse


class RefreshRequest(BaseModel):
    refresh_token: str


class MeStoreResponse(BaseModel):
    id: str
    name: str
    slug: str
    tenant_id: str


class MeResponse(BaseModel):
    id: str
    name: str
    email: str
    role: str
    tenant_role: str | None = None
    is_admin: bool
    is_active: bool
    email_verified_at: datetime | None = None
    stores: list[MeStoreResponse] = []


class ForgotPasswordRequest(BaseModel):
    email: str


class ResetPasswordRequest(BaseModel):
    token: str
    password: str = Field(min_length=8)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    return bcrypt.checkpw(plain_password.encode("utf-8"), hashed_password.encode("utf-8"))


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def _ttl_until(exp: int | float | None) -> int:
    """Seconds until a JWT `exp` claim, floored at 1. Used as revocation TTL."""
    if not exp:
        return 1
    return max(1, int(exp - datetime.now(UTC).timestamp()))


def _user_to_response(user: User, role: str | None = None) -> UserResponse:
    return UserResponse(
        id=str(user.id),
        name=user.name,
        email=user.email,
        role=role or user.role,
        is_admin=user.is_platform_admin,
        is_active=user.is_active,
        email_verified_at=user.email_verified_at,
    )


async def _resolve_effective_role(user: User, db: AsyncSession) -> str:
    if user.is_platform_admin:
        return "admin"
    result = await db.execute(select(TenantMember).where(TenantMember.user_id == user.id).limit(1))
    member = result.scalar_one_or_none()
    if member:
        return member.role
    return user.role


async def _get_user_stores(user: User, db: AsyncSession) -> list[MeStoreResponse]:
    if user.is_platform_admin:
        result = await db.execute(
            select(Store).where(Store.is_active.is_(True)).order_by(Store.name)
        )
        stores = result.scalars().all()
    else:
        memberships = (
            (await db.execute(select(TenantMember).where(TenantMember.user_id == user.id)))
            .scalars()
            .all()
        )
        tenant_ids = [m.tenant_id for m in memberships]
        if not tenant_ids:
            return []
        result = await db.execute(
            select(Store).where(Store.tenant_id.in_(tenant_ids), Store.is_active.is_(True))
        )
        stores = result.scalars().all()

    return [
        MeStoreResponse(id=str(s.id), name=s.name, slug=s.slug, tenant_id=str(s.tenant_id))
        for s in stores
    ]


@router.post("/login", response_model=LoginResponse)
async def login(body: LoginRequest, db: AsyncSession = Depends(get_db)) -> LoginResponse:
    email_hash = hashlib.sha256(body.email.lower().strip().encode()).hexdigest()[:16]
    if not await rate_limiter.is_allowed(
        f"rl:acct:{email_hash}:/api/v1/auth/login",
        max_requests=5,
        window_seconds=60.0
    ):
        raise error_response("rate_limit.login", 429)

    result = await db.execute(
        select(User).where(User.email == body.email, User.is_active.is_(True))
    )
    user = result.scalar_one_or_none()

    if not user or not verify_password(body.password, user.hashed_password):
        raise error_response("auth.invalid_credentials", 401)

    effective_role = await _resolve_effective_role(user, db)

    if (
        body.scope != "storefront"
        and not user.is_platform_admin
        and not is_staff_role(effective_role)
    ):
        raise error_response("auth.access_denied", 403)

    access_token = create_access_token(
        subject=str(user.id),
        extra_claims={
            "email": user.email,
            "is_admin": user.is_platform_admin,
            "role": effective_role,
        },
    )
    refresh_token = create_refresh_token(subject=str(user.id))

    return LoginResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        user=_user_to_response(user, effective_role),
    )


@router.post("/refresh", response_model=LoginResponse)
async def refresh_token(
    request: Request,
    body: RefreshRequest,
    db: AsyncSession = Depends(get_db),
) -> LoginResponse:
    try:
        claims = verify_token(body.refresh_token, expected_type="refresh")
    except Exception:
        raise error_response("auth.invalid_refresh_token", 401) from None

    jti = claims.get("jti", "")
    if await auth_store.is_revoked(jti):
        raise error_response("auth.token_invalid", 401)

    user_id = UUID(claims["sub"])
    result = await db.execute(select(User).where(User.id == user_id, User.is_active.is_(True)))
    user = result.scalar_one_or_none()
    if not user:
        raise error_response("auth.user_not_found", 401)

    effective_role = await _resolve_effective_role(user, db)
    access_token = create_access_token(
        subject=str(user.id),
        extra_claims={
            "email": user.email,
            "is_admin": user.is_platform_admin,
            "role": effective_role,
        },
    )
    new_refresh = create_refresh_token(subject=str(user.id))
    await auth_store.revoke_jti(jti, _ttl_until(claims.get("exp")))

    audit_entry = AuditLog(
        id=uuid4(),
        user_id=user.id,
        action="token_rotated",
        entity_type="refresh_token",
        entity_id=jti,
        changes=f'{{"new_jti": "{verify_token(new_refresh).get("jti", "")}"}}',
        ip_address=request.client.host if request.client else "",
    )
    db.add(audit_entry)
    await db.commit()

    return LoginResponse(
        access_token=access_token,
        refresh_token=new_refresh,
        user=_user_to_response(user, effective_role),
    )


@router.post("/logout")
async def logout(
    request: Request,
    body: RefreshRequest | None = None,
    current_user: User = Depends(require_auth),
    db: AsyncSession = Depends(get_db),
) -> dict[str, str]:
    if body and body.refresh_token:
        try:
            claims = verify_token(body.refresh_token, expected_type="refresh")
            jti = claims.get("jti", "")
            await auth_store.revoke_jti(jti, _ttl_until(claims.get("exp")))

            audit_entry = AuditLog(
                id=uuid4(),
                user_id=current_user.id,
                action="token_revoked",
                entity_type="refresh_token",
                entity_id=jti,
                changes='{"reason": "logout"}',
                ip_address=request.client.host if request.client else "",
            )
            db.add(audit_entry)
            await db.commit()
        except Exception:
            pass
    return {"message": "Logged out"}


@router.get("/me", response_model=MeResponse)
async def me(
    current_user: User = Depends(require_auth),
    db: AsyncSession = Depends(get_db),
) -> MeResponse:
    effective_role = await _resolve_effective_role(current_user, db)
    stores = await _get_user_stores(current_user, db)

    tenant_role = None
    if stores:
        member = await get_tenant_member(current_user, UUID(stores[0].tenant_id), db)
        tenant_role = member.role if member else None

    return MeResponse(
        id=str(current_user.id),
        name=current_user.name,
        email=current_user.email,
        role=effective_role,
        tenant_role=tenant_role,
        is_admin=current_user.is_platform_admin,
        is_active=current_user.is_active,
        email_verified_at=current_user.email_verified_at,
        stores=stores,
    )


@router.post("/forgot-password")
async def forgot_password(
    body: ForgotPasswordRequest,
    db: AsyncSession = Depends(get_db),
) -> dict[str, str]:
    """Always returns success (anti-enumeration)."""
    email_hash = hashlib.sha256(body.email.lower().strip().encode()).hexdigest()[:16]
    if not await rate_limiter.is_allowed(
        f"rl:acct:{email_hash}:/api/v1/auth/forgot-password",
        max_requests=3,
        window_seconds=300.0
    ):
        raise error_response("rate_limit.forgot_password", 429)

    result = await db.execute(select(User).where(User.email == body.email))
    user = result.scalar_one_or_none()
    if user:
        token = secrets.token_urlsafe(32)
        await auth_store.store_reset_token(token, str(user.id))

        # Resolve Store associated with the user for SMTP config/metadata
        store = None
        if user.is_platform_admin:
            store_res = await db.execute(select(Store).where(Store.is_active.is_(True)).limit(1))
            store = store_res.scalar_one_or_none()
        else:
            member_res = await db.execute(
                select(TenantMember).where(TenantMember.user_id == user.id).limit(1)
            )
            member = member_res.scalar_one_or_none()
            if member:
                store_res = await db.execute(
                    select(Store)
                    .where(Store.tenant_id == member.tenant_id, Store.is_active.is_(True))
                    .limit(1)
                )
                store = store_res.scalar_one_or_none()

        email_channel = EmailChannel()
        reset_url = f"{settings.admin_app_url}/login/reset?token={token}"

        store_name = store.name if store else settings.store_name
        email_body = (
            f"Olá, {user.name}!\n\n"
            "Recebemos uma solicitação de redefinição de senha para sua conta vinculada "
            f"à loja {store_name}.\n"
            f"Para definir uma nova senha, clique no link abaixo ou copie-o no seu navegador:\n\n"
            f"{reset_url}\n\n"
            f"Este link é válido por 30 minutos.\n"
            f"Se você não solicitou essa redefinição, por favor ignore este e-mail."
        )

        await email_channel.send(
            to=user.email,
            subject="Recuperação de senha",
            body=email_body,
            metadata={"store": store} if store else None
        )

        print(f"[DEV] Password reset token for {body.email}: {token}")
    return {"message": "Se o e-mail existir, você receberá instruções de recuperação."}


@router.post("/reset-password")
async def reset_password(
    body: ResetPasswordRequest,
    db: AsyncSession = Depends(get_db),
) -> dict[str, str]:
    user_id_str = await auth_store.consume_reset_token(body.token)
    if not user_id_str:
        raise error_response("auth.token_invalid", 400)

    user_id = UUID(user_id_str)
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        raise error_response("auth.user_not_found", 400)

    user.hashed_password = hash_password(body.password)
    await db.commit()

    return {"message": "Senha alterada com sucesso"}


class RegisterRequest(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    email: str = Field(pattern=r"^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$")
    password: str = Field(min_length=8)
    phone: str = ""
    whatsapp_opt_in: bool = False


@router.post("/register")
async def register(
    body: RegisterRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
    store: Store | None = Depends(get_current_store),
) -> LoginResponse:
    existing = (await db.execute(select(User).where(User.email == body.email))).scalar_one_or_none()
    if existing:
        raise error_response("auth.email_exists", 409)

    user = User(
        id=uuid4(),
        name=body.name,
        email=body.email,
        hashed_password=hash_password(body.password),
        role="customer",
        phone=body.phone,
        is_admin=False,
        is_active=True,
    )
    db.add(user)
    await db.flush()
    if store is not None:
        await upsert_whatsapp_consent(
            db,
            store=store,
            user=user,
            opted_in=body.whatsapp_opt_in,
            source="registration",
            email=body.email,
            phone=body.phone,
            ip_address=request.client.host if request.client else "",
            request_id=request.headers.get("x-request-id", ""),
        )
    await db.commit()

    access_token = create_access_token(
        subject=str(user.id),
        extra_claims={"email": user.email, "is_admin": False, "role": "customer"},
    )
    refresh_token = create_refresh_token(subject=str(user.id))

    return LoginResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        user=_user_to_response(user),
    )


# ============================================================
# E5 — Social OAuth (Google / Apple)
# ============================================================


async def _issue_tokens(user: User, db: AsyncSession) -> tuple[str, str, str]:
    """Issue (access, refresh, effective_role) for a user."""
    effective_role = await _resolve_effective_role(user, db)
    access = create_access_token(
        subject=str(user.id),
        extra_claims={
            "email": user.email,
            "is_admin": user.is_platform_admin,
            "role": effective_role,
        },
    )
    refresh = create_refresh_token(subject=str(user.id))
    return access, refresh, effective_role


def _frontend_base(flow: str) -> str:
    return settings.admin_app_url if flow == "admin" else settings.storefront_app_url


def _callback_redirect(flow: str, access: str, refresh: str) -> RedirectResponse:
    # Tokens travel in the URL fragment (never sent to a server / not logged).
    base = _frontend_base(flow).rstrip("/")
    return RedirectResponse(
        f"{base}/auth/callback#access_token={access}&refresh_token={refresh}", status_code=302
    )


def _error_redirect(flow: str, code: str) -> RedirectResponse:
    base = _frontend_base(flow).rstrip("/")
    return RedirectResponse(f"{base}/login?error={code}", status_code=302)


async def _login_or_link_oauth(
    db: AsyncSession, identity: oauth.OAuthIdentity, request: Request
) -> User:
    """Find/link/create a local user for a social identity. Secure linking:
    only auto-links to an existing account when the provider asserts a
    *verified* email matching that account."""
    # 1) Existing social link?
    linked = (
        await db.execute(
            select(OAuthAccount).where(
                OAuthAccount.provider == identity.provider,
                OAuthAccount.provider_user_id == identity.sub,
            )
        )
    ).scalar_one_or_none()
    if linked:
        user = (
            await db.execute(select(User).where(User.id == linked.user_id))
        ).scalar_one_or_none()
        if user and user.is_active:
            return user

    # 2) Link to an existing user by verified email.
    user = None
    if identity.email:
        user = (
            await db.execute(select(User).where(User.email == identity.email))
        ).scalar_one_or_none()
        if user and not identity.email_verified:
            # Email not verified by provider → refuse silent takeover.
            raise oauth.OAuthError("Email não verificado pelo provedor")

    # 3) Create a new user if none.
    if user is None:
        user = User(
            id=uuid4(),
            name=identity.name or (identity.email.split("@")[0] if identity.email else "Usuário"),
            email=identity.email or f"{identity.provider}_{identity.sub}@oauth.local",
            hashed_password=hash_password(secrets.token_urlsafe(32)),  # unusable password
            role="customer",
            is_admin=False,
            is_active=True,
            email_verified_at=datetime.now(UTC) if identity.email_verified else None,
        )
        db.add(user)
        await db.flush()

    # Persist the social link (idempotent on unique constraint).
    db.add(
        OAuthAccount(
            id=uuid4(),
            user_id=user.id,
            provider=identity.provider,
            provider_user_id=identity.sub,
            email=identity.email,
        )
    )
    db.add(
        AuditLog(
            id=uuid4(),
            user_id=user.id,
            action="oauth_login",
            entity_type="oauth_account",
            entity_id=f"{identity.provider}:{identity.sub}",
            changes=f'{{"provider": "{identity.provider}"}}',
            ip_address=request.client.host if request.client else "",
        )
    )
    await db.commit()
    return user


@router.get("/oauth/{provider}/start")
async def oauth_start(provider: str, flow: str = "storefront") -> RedirectResponse:
    if not settings.oauth_enabled or not oauth.provider_configured(provider):
        raise error_response("auth.access_denied", 404)
    state = secrets.token_urlsafe(24)
    await auth_store.store_oauth_state(state, f"{provider}:{flow}")
    return RedirectResponse(oauth.authorize_url(provider, state), status_code=302)


@router.get("/oauth/{provider}/callback", operation_id="oauth_callback_get")
async def oauth_callback_get(
    provider: str, request: Request, db: AsyncSession = Depends(get_db)
) -> RedirectResponse:
    return await _oauth_callback(provider=provider, request=request, db=db)


@router.post("/oauth/{provider}/callback", operation_id="oauth_callback_post")
async def oauth_callback_post(
    provider: str, request: Request, db: AsyncSession = Depends(get_db)
) -> RedirectResponse:
    return await _oauth_callback(provider=provider, request=request, db=db)


async def _oauth_callback(
    provider: str, request: Request, db: AsyncSession
) -> RedirectResponse:
    # Apple uses response_mode=form_post; Google uses query params.
    code = request.query_params.get("code")
    state = request.query_params.get("state")
    if request.method == "POST":
        form = await request.form()
        form_code = form.get("code")
        form_state = form.get("state")
        code = code or (form_code if isinstance(form_code, str) else None)
        state = state or (form_state if isinstance(form_state, str) else None)

    payload = await auth_store.consume_oauth_state(state or "")
    flow = payload.split(":", 1)[1] if payload and ":" in payload else "storefront"

    if not settings.oauth_enabled or not payload or not payload.startswith(f"{provider}:"):
        return _error_redirect(flow, "oauth_state")
    if not code:
        return _error_redirect(flow, "oauth_code")

    try:
        identity = await oauth.exchange(provider, code)
        user = await _login_or_link_oauth(db, identity, request)
    except oauth.OAuthError:
        return _error_redirect(flow, "oauth_failed")

    access, refresh, _ = await _issue_tokens(user, db)
    return _callback_redirect(flow, access, refresh)


# ============================================================
# E5 — Magic link (passwordless)
# ============================================================


class MagicLinkRequest(BaseModel):
    email: str
    flow: str = "storefront"


@router.post("/magic-link/request")
async def magic_link_request(
    body: MagicLinkRequest, request: Request, db: AsyncSession = Depends(get_db)
) -> dict[str, str]:
    """Always returns success (anti-enumeration). Sends a link only if the
    account exists and magic link is enabled."""
    if not settings.magic_link_enabled:
        raise error_response("auth.access_denied", 404)

    email = body.email.lower().strip()
    email_hash = hashlib.sha256(email.encode()).hexdigest()[:16]
    if not await rate_limiter.is_allowed(
        f"rl:acct:{email_hash}:/api/v1/auth/magic-link", max_requests=3, window_seconds=300.0
    ):
        raise error_response("rate_limit.forgot_password", 429)

    user = (await db.execute(select(User).where(User.email == email))).scalar_one_or_none()
    if user and user.is_active:
        token = create_magic_token(email, settings.magic_link_ttl_seconds)
        base = _frontend_base(body.flow).rstrip("/")
        link = f"{base}/auth/magic?token={token}"
        await EmailChannel().send(
            to=email,
            subject="Seu link de acesso",
            body=(
                f"Olá, {user.name}!\n\n"
                f"Use o link abaixo para entrar sem senha (válido por "
                f"{settings.magic_link_ttl_seconds // 60} minutos):\n\n{link}\n\n"
                "Se você não solicitou, ignore este e-mail."
            ),
        )
        print(f"[DEV] Magic link for {email}: {link}")
    return {"message": "Se o e-mail existir, você receberá um link de acesso."}


@router.get("/magic-link/verify")
async def magic_link_verify(
    token: str, flow: str = "storefront", db: AsyncSession = Depends(get_db)
) -> RedirectResponse:
    try:
        claims = verify_magic_token(token)
    except Exception:
        return _error_redirect(flow, "magic_invalid")

    jti = claims.get("jti", "")
    ttl = _ttl_until(claims.get("exp"))
    if not await auth_store.mark_magic_used(jti, ttl):
        return _error_redirect(flow, "magic_used")

    email = claims.get("sub", "")
    user = (await db.execute(select(User).where(User.email == email))).scalar_one_or_none()
    if not user or not user.is_active:
        return _error_redirect(flow, "magic_invalid")

    if user.email_verified_at is None:
        user.email_verified_at = datetime.now(UTC)
        await db.commit()

    access, refresh, _ = await _issue_tokens(user, db)
    return _callback_redirect(flow, access, refresh)


# ============================================================
# E5 — Onboarding
# ============================================================


class OnboardingStatusResponse(BaseModel):
    completed: bool


@router.get("/onboarding/status", response_model=OnboardingStatusResponse)
async def onboarding_status(
    current_user: User = Depends(require_auth),
) -> OnboardingStatusResponse:
    return OnboardingStatusResponse(completed=current_user.onboarding_completed_at is not None)


@router.post("/onboarding/complete", response_model=OnboardingStatusResponse)
async def onboarding_complete(
    current_user: User = Depends(require_auth),
    db: AsyncSession = Depends(get_db),
    store: Store | None = Depends(get_current_store),
) -> OnboardingStatusResponse:
    changed = False
    if current_user.onboarding_completed_at is None:
        current_user.onboarding_completed_at = datetime.now(UTC)
        changed = True

    target_store = store
    if target_store is None:
        tenant_id = (
            await db.execute(
                select(TenantMember.tenant_id)
                .where(TenantMember.user_id == current_user.id)
                .order_by(TenantMember.created_at.asc())
                .limit(1)
            )
        ).scalar_one_or_none()
        if tenant_id is not None:
            target_store = (
                await db.execute(
                    select(Store)
                    .where(Store.tenant_id == tenant_id)
                    .order_by(Store.created_at.asc())
                    .limit(1)
                )
            ).scalar_one_or_none()

    if target_store is not None and not target_store.is_active:
        target_store.is_active = True
        changed = True

    if changed:
        await db.commit()
    return OnboardingStatusResponse(completed=True)


# ============================================================
# Invite Accept (public — no auth required)
# ============================================================


class AcceptInviteRequest(BaseModel):
    token: str
    name: str = ""
    password: str = Field("", min_length=0)


@router.post("/accept-invite")
async def accept_invite(
    body: AcceptInviteRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
) -> dict:
    """Accept a tenant invitation. Creates user if not exists, adds TenantMember."""
    now = datetime.now(UTC)

    invite = (
        await db.execute(
            select(InviteToken).where(
                InviteToken.token == body.token,
                InviteToken.accepted_at.is_(None),
            )
        )
    ).scalar_one_or_none()

    if not invite:
        raise error_response("Invalid or already used invite token", 404)

    if invite.expires_at < now:
        raise error_response("Invite token has expired", 410)

    # Check if user already exists
    existing_user = (
        await db.execute(select(User).where(User.email == invite.email))
    ).scalar_one_or_none()

    if existing_user:
        user = existing_user
        # Check if already a member of this tenant
        member = (
            await db.execute(
                select(TenantMember).where(
                    TenantMember.user_id == user.id,
                    TenantMember.tenant_id == invite.tenant_id,
                )
            )
        ).scalar_one_or_none()
        if member:
            # Already a member — just mark invite accepted
            invite.accepted_at = now
            await db.commit()
            access, refresh, _ = await _issue_tokens(user, db)
            return {
                "data": {
                    "access_token": access,
                    "refresh_token": refresh,
                    "token_type": "bearer",
                    "user": {
                        "id": str(user.id),
                        "name": user.name,
                        "email": user.email,
                        "role": member.role,
                    },
                    "already_member": True,
                }
            }
    else:
        # Create new user
        if not body.password or len(body.password) < 8:
            raise error_response("Password must be at least 8 characters", 422)

        user = User(
            id=uuid4(),
            name=body.name or invite.email.split("@")[0],
            email=invite.email,
            hashed_password=bcrypt.hashpw(
                body.password.encode("utf-8"), bcrypt.gensalt()
            ).decode("utf-8"),
            role=invite.role,
            is_admin=False,  # tenant role comes from TenantMember, never the platform flag
            is_active=True,
            email_verified_at=now,  # Verified via invite
        )
        db.add(user)
        await db.flush()

    # Create TenantMember
    db.add(
        TenantMember(
            id=uuid4(),
            tenant_id=invite.tenant_id,
            user_id=user.id,
            role=invite.role,
        )
    )

    # Mark invite accepted
    invite.accepted_at = now

    # Audit log
    # Find a store for audit context
    store = (
        await db.execute(
            select(Store).where(
                Store.tenant_id == invite.tenant_id,
                Store.is_active.is_(True),
            ).limit(1)
        )
    ).scalar_one_or_none()

    db.add(
        AuditLog(
            id=uuid4(),
            store_id=store.id if store else None,
            user_id=user.id,
            action="invite.accepted",
            entity_type="tenant_member",
            entity_id=str(invite.tenant_id),
            changes='{"role": "' + invite.role + '"}',
            ip_address=request.client.host if request.client else "",
        )
    )

    await db.commit()

    access, refresh, _ = await _issue_tokens(user, db)
    return {
        "data": {
            "access_token": access,
            "refresh_token": refresh,
            "token_type": "bearer",
            "user": {
                "id": str(user.id),
                "name": user.name,
                "email": user.email,
                "role": invite.role,
            },
        }
    }


# ============================================================
# Admin Self-Registration & Verification
# ============================================================


class AdminRegisterRequest(BaseModel):
    name: str = Field(min_length=3, max_length=100)
    email: str = Field(pattern=r"^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$")
    password: str
    store_name: str = Field(min_length=3, max_length=60)
    store_slug: str | None = None

    @field_validator("password")
    @classmethod
    def validate_password_strength(cls, value: str) -> str:
        if len(value) < 8:
            raise ValueError("A senha deve ter pelo menos 8 caracteres.")
        if not re.search(r"[a-z]", value):
            raise ValueError("A senha deve conter pelo menos uma letra minúscula.")
        if not re.search(r"[A-Z]", value):
            raise ValueError("A senha deve conter pelo menos uma letra maiúscula.")
        if not re.search(r"[0-9]", value):
            raise ValueError("A senha deve conter pelo menos um número.")
        if not re.search(r"[!@#$%^&*(),.?\":{}|<>]", value):
            raise ValueError("A senha deve conter pelo menos um caractere especial.")
        return value


class VerifyEmailRequest(BaseModel):
    token: str


class ResendVerificationRequest(BaseModel):
    email: str


def _slugify(name: str) -> str:
    return re.sub(r'[^a-z0-9]+', '-', name.lower()).strip('-')


async def _unique_slug_both(base_slug: str, db: AsyncSession) -> str:
    async def check_exists(slug: str) -> bool:
        t_exists = (
            await db.execute(select(Tenant.id).where(Tenant.slug == slug).limit(1))
        ).scalar_one_or_none()
        if t_exists is not None:
            return True
        s_exists = (
            await db.execute(select(Store.id).where(Store.slug == slug).limit(1))
        ).scalar_one_or_none()
        if s_exists is not None:
            return True
        return False

    if not await check_exists(base_slug):
        return base_slug
    for _ in range(20):
        candidate = f"{base_slug}-{random.randint(1000, 9999)}"
        if not await check_exists(candidate):
            return candidate
    raise HTTPException(status_code=409, detail="Não foi possível gerar um slug único")


@router.post("/register-admin", response_model=LoginResponse)
async def register_admin(
    body: AdminRegisterRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
) -> LoginResponse:
    existing = (await db.execute(select(User).where(User.email == body.email))).scalar_one_or_none()
    if existing:
        raise error_response("auth.email_exists", 409)

    slug_base = body.store_slug.strip() if body.store_slug else _slugify(body.store_name)
    slug = await _unique_slug_both(slug_base, db)

    user = User(
        id=uuid4(),
        name=body.name,
        email=body.email,
        hashed_password=hash_password(body.password),
        role="owner",
        is_active=True,
        email_verified_at=None,
    )
    db.add(user)
    await db.flush()

    tenant = Tenant(
        id=uuid4(),
        name=body.store_name,
        slug=slug,
        is_active=True,
    )
    db.add(tenant)
    await db.flush()

    from apps.api.src.domain.stores.schemas import DEFAULT_STORE_SETTINGS
    store_settings = deepcopy(DEFAULT_STORE_SETTINGS.model_dump(mode="json"))
    store_settings["theme"]["wordmark"] = body.store_name

    store = Store(
        id=uuid4(),
        tenant_id=tenant.id,
        name=body.store_name,
        slug=slug,
        settings=json.dumps(store_settings, ensure_ascii=False),
        is_active=True,
    )
    db.add(store)
    await db.flush()

    member = TenantMember(
        id=uuid4(),
        tenant_id=tenant.id,
        user_id=user.id,
        role="owner",
    )
    db.add(member)

    from apps.api.src.domain.plans import ensure_trial_subscription
    await ensure_trial_subscription(db, tenant.id)

    db.add(AuditLog(
        id=uuid4(),
        store_id=None,
        user_id=user.id,
        action="tenant.created",
        entity_type="tenant",
        entity_id=str(tenant.id),
        changes=json.dumps({"name": tenant.name, "slug": tenant.slug}),
        ip_address=request.client.host if request.client else "",
    ))
    db.add(AuditLog(
        id=uuid4(),
        store_id=store.id,
        user_id=user.id,
        action="store.created",
        entity_type="store",
        entity_id=str(store.id),
        changes=json.dumps({"name": store.name, "slug": store.slug}),
        ip_address=request.client.host if request.client else "",
    ))

    await db.commit()

    token = create_email_verification_token(body.email)
    verify_url = f"{settings.admin_app_url}/auth/verify-email?token={token}"

    email_channel = EmailChannel()
    email_body = (
        f"Olá, {user.name}!\n\n"
        f"Bem-vindo à FastShopping! Sua loja '{body.store_name}' foi criada com sucesso "
        "no plano de testes.\n"
        "Confirme seu endereço de e-mail clicando no link abaixo ou copiando-o no "
        "seu navegador para ativar todos os recursos:\n\n"
        f"{verify_url}\n\n"
        "Este link é válido por 24 horas.\n"
        "Bons negócios!"
    )
    await email_channel.send(
        to=body.email,
        subject="Bem-vindo à FastShopping - Confirme seu e-mail",
        body=email_body
    )

    print(f"[DEV] Email verification token for {body.email}: {token}")

    access_token = create_access_token(
        subject=str(user.id),
        extra_claims={"email": user.email, "is_admin": user.is_platform_admin, "role": "owner"},
    )
    refresh_token = create_refresh_token(subject=str(user.id))

    return LoginResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        user=_user_to_response(user, "owner"),
    )


@router.post("/verify-email")
async def verify_email(
    body: VerifyEmailRequest,
    db: AsyncSession = Depends(get_db),
) -> dict[str, str]:
    try:
        email = verify_email_verification_token(body.token)
    except Exception:
        raise error_response("auth.token_invalid", 400) from None

    result = await db.execute(select(User).where(User.email == email))
    user = result.scalar_one_or_none()
    if not user:
        raise error_response("auth.user_not_found", 400)

    user.email_verified_at = datetime.now(UTC)
    await db.commit()
    return {"message": "E-mail verificado com sucesso"}


@router.post("/resend-verification")
async def resend_verification(
    body: ResendVerificationRequest,
    db: AsyncSession = Depends(get_db),
) -> dict[str, str]:
    email = body.email.lower().strip()
    email_hash = hashlib.sha256(email.encode()).hexdigest()[:16]
    if not await rate_limiter.is_allowed(
        f"rl:acct:{email_hash}:/api/v1/auth/resend-verification",
        max_requests=1,
        window_seconds=60.0
    ):
        raise error_response("rate_limit.resend_verification", 429)

    user = (await db.execute(select(User).where(User.email == email))).scalar_one_or_none()
    if user:
        if user.email_verified_at is not None:
            return {"message": "E-mail já verificado"}

        token = create_email_verification_token(email)
        verify_url = f"{settings.admin_app_url}/auth/verify-email?token={token}"

        email_channel = EmailChannel()
        email_body = (
            f"Olá, {user.name}!\n\n"
            "Confirme seu endereço de e-mail para ativar sua conta na FastShopping.\n"
            f"Clique no link abaixo ou copie-o no seu navegador:\n\n"
            f"{verify_url}\n\n"
            "Este link é válido por 24 horas.\n"
            "Se você não se cadastrou na nossa plataforma, por favor ignore este e-mail."
        )

        await email_channel.send(
            to=email,
            subject="Verifique seu e-mail",
            body=email_body
        )

        print(f"[DEV] Email verification token for {email}: {token}")

    return {
        "message": "Se o e-mail não estiver verificado, um novo link de confirmação foi enviado."
    }


