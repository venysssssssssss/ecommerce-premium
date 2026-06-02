from __future__ import annotations

import hashlib
import secrets
from datetime import UTC, datetime
from uuid import UUID, uuid4

import bcrypt
from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from apps.api.src.api.v1.dependencies.auth import get_current_store, require_auth
from apps.api.src.api.v1.dependencies.tenant import get_tenant_member
from apps.api.src.core import auth_store
from apps.api.src.core.config import settings
from apps.api.src.core.database import get_db
from apps.api.src.core.security import (
    create_access_token,
    create_refresh_token,
    is_staff_role,
    verify_token,
    rate_limiter,
)
from apps.api.src.domain.customers.consent import upsert_whatsapp_consent
from apps.api.src.domain.notifications.channels import EmailChannel
from apps.api.src.infrastructure.db.models import AuditLog, Store, TenantMember, User

router = APIRouter()


class LoginRequest(BaseModel):
    email: str
    password: str


class UserResponse(BaseModel):
    id: str
    name: str
    email: str
    role: str
    is_admin: bool
    is_active: bool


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
        is_admin=user.is_admin,
        is_active=user.is_active,
    )


async def _resolve_effective_role(user: User, db: AsyncSession) -> str:
    if user.is_admin:
        return "admin"
    result = await db.execute(select(TenantMember).where(TenantMember.user_id == user.id).limit(1))
    member = result.scalar_one_or_none()
    if member:
        return member.role
    return user.role


async def _get_user_stores(user: User, db: AsyncSession) -> list[MeStoreResponse]:
    if user.is_admin:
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
        raise HTTPException(
            status_code=429,
            detail="Too many login attempts. Please try again later."
        )

    result = await db.execute(
        select(User).where(User.email == body.email, User.is_active.is_(True))
    )
    user = result.scalar_one_or_none()

    if not user or not verify_password(body.password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Invalid email or password")

    effective_role = await _resolve_effective_role(user, db)

    if not user.is_admin and not is_staff_role(effective_role):
        raise HTTPException(
            status_code=403,
            detail="Acesso restrito à equipe administrativa",
        )

    access_token = create_access_token(
        subject=str(user.id),
        extra_claims={"email": user.email, "is_admin": user.is_admin, "role": effective_role},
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
        raise HTTPException(status_code=401, detail="Invalid refresh token") from None

    jti = claims.get("jti", "")
    if await auth_store.is_revoked(jti):
        raise HTTPException(status_code=401, detail="Refresh token revoked")

    user_id = UUID(claims["sub"])
    result = await db.execute(select(User).where(User.id == user_id, User.is_active.is_(True)))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=401, detail="User not found")

    effective_role = await _resolve_effective_role(user, db)
    access_token = create_access_token(
        subject=str(user.id),
        extra_claims={"email": user.email, "is_admin": user.is_admin, "role": effective_role},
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
        is_admin=current_user.is_admin,
        is_active=current_user.is_active,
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
        raise HTTPException(
            status_code=429,
            detail="Too many request attempts. Please try again later."
        )

    result = await db.execute(select(User).where(User.email == body.email))
    user = result.scalar_one_or_none()
    if user:
        token = secrets.token_urlsafe(32)
        await auth_store.store_reset_token(token, str(user.id))

        # Resolve Store associated with the user for SMTP config/metadata
        store = None
        if user.is_admin:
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
        raise HTTPException(status_code=400, detail="Token inválido ou expirado")

    user_id = UUID(user_id_str)
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=400, detail="Usuário não encontrado")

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
        raise HTTPException(status_code=409, detail="Email already registered")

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
