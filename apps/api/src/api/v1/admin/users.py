"""Admin user management — CRUD for platform users."""

from __future__ import annotations

from typing import Any
from uuid import UUID, uuid4

import bcrypt
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from apps.api.src.api.v1.dependencies.auth import require_auth, require_permission, require_store
from apps.api.src.core.database import get_db
from apps.api.src.infrastructure.db.models import InviteToken, Store, TenantMember, User

router = APIRouter(
    dependencies=[Depends(require_auth), Depends(require_permission("manage_users"))]
)


class UserCreate(BaseModel):
    name: str
    email: str
    password: str
    role: str = "support"
    is_active: bool = True
    phone: str = ""


class UserUpdate(BaseModel):
    name: str | None = None
    email: str | None = None
    password: str | None = None
    role: str | None = None
    is_active: bool | None = None
    phone: str | None = None


class UserOut(BaseModel):
    id: str
    name: str
    email: str
    role: str
    is_admin: bool
    is_active: bool
    phone: str
    created_at: str
    updated_at: str | None = None

    model_config = {"from_attributes": True}


def _user_to_out(user: User) -> dict[str, Any]:
    return {
        "id": str(user.id),
        "name": user.name,
        "email": user.email,
        "role": user.role,
        "is_admin": user.is_platform_admin,
        "is_active": user.is_active,
        "phone": user.phone,
        "created_at": user.created_at.isoformat() if user.created_at else "",
        "updated_at": user.updated_at.isoformat() if user.updated_at else None,
    }


@router.get("")
async def list_users(
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
    search: str | None = None,
    role: str | None = None,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    member_user_ids = (
        (
            await db.execute(
                select(TenantMember.user_id).where(TenantMember.tenant_id == store.tenant_id)
            )
        )
        .scalars()
        .all()
    )

    if not member_user_ids:
        return {"data": [], "meta": {"page": page, "per_page": per_page, "total": 0}}

    query = select(User).where(User.id.in_(member_user_ids)).order_by(User.created_at.desc())
    if search:
        query = query.where(User.name.ilike(f"%{search}%") | User.email.ilike(f"%{search}%"))
    if role:
        query = query.where(User.role == role)

    count_q = select(func.count(User.id)).where(User.id.in_(member_user_ids))
    if search:
        count_q = count_q.where(User.name.ilike(f"%{search}%") | User.email.ilike(f"%{search}%"))
    if role:
        count_q = count_q.where(User.role == role)
    total = (await db.execute(count_q)).scalar() or 0

    offset = (page - 1) * per_page
    rows = (await db.execute(query.offset(offset).limit(per_page))).scalars().all()

    return {
        "data": [_user_to_out(u) for u in rows],
        "meta": {"page": page, "per_page": per_page, "total": total},
    }


class InviteBody(BaseModel):
    email: str
    role: str = "support"
    name: str = ""


async def _provision_invite(
    db: AsyncSession,
    store: Store,
    current_user: User,
    email: str,
    role: str,
    name: str,
) -> dict[str, Any]:
    """Create user/member/invite rows for one invite. No commit, no email.

    Returns data needed to send the invite email after the caller commits.
    Raises HTTPException (limit/conflict) so callers can report per-row.
    """
    import secrets
    from datetime import UTC, datetime, timedelta

    from apps.api.src.domain.entitlements import check_user_limit, increment_usage

    await check_user_limit(db, store.tenant_id)

    existing = (await db.execute(select(User).where(User.email == email))).scalar_one_or_none()
    temp_password = secrets.token_urlsafe(12)

    if existing:
        user = existing
        member = (
            await db.execute(
                select(TenantMember).where(
                    TenantMember.user_id == user.id,
                    TenantMember.tenant_id == store.tenant_id,
                )
            )
        ).scalar_one_or_none()
        if member:
            raise HTTPException(status_code=409, detail="User already member of this tenant")
    else:
        user = User(
            id=uuid4(),
            name=name or email.split("@")[0],
            email=email,
            hashed_password=bcrypt.hashpw(temp_password.encode(), bcrypt.gensalt()).decode(),
            role=role,
            is_admin=False,
            is_active=True,
        )
        db.add(user)
        await db.flush()

    db.add(
        TenantMember(
            id=uuid4(),
            tenant_id=store.tenant_id,
            user_id=user.id,
            role=role,
        )
    )

    invite_token = secrets.token_urlsafe(32)
    expires = datetime.now(UTC) + timedelta(days=7)
    invite = InviteToken(
        id=uuid4(),
        tenant_id=store.tenant_id,
        email=email,
        role=role,
        token=invite_token,
        invited_by=current_user.id,
        expires_at=expires,
    )
    db.add(invite)
    await increment_usage(db, store.tenant_id, "max_users")
    await db.flush()

    return {
        "invite_id": str(invite.id),
        "token": invite_token,
        "user_id": str(user.id),
        "email": email,
        "role": role,
        "expires_at": expires.isoformat(),
        "temp_password": temp_password,
    }


async def _send_invite_email(
    store: Store, email: str, role: str, token: str, temp_password: str
) -> None:
    from apps.api.src.core.config import settings
    from apps.api.src.domain.notifications.channels import EmailChannel

    invite_url = f"{settings.admin_app_url}/auth/accept-invite?token={token}"
    email_body = (
        f"Olá!\n\nVocê foi convidado para participar da loja {store.name} como {role}.\n"
        f"Use o link abaixo para concluir seu cadastro:\n\n{invite_url}\n\n"
        f"Sua senha temporária é: {temp_password}\n\nSeja bem-vindo!"
    )
    await EmailChannel().send(
        to=email,
        subject=f"Convite para a loja {store.name}",
        body=email_body,
        metadata={"store": store},
    )


@router.post("/invite")
async def invite_user(
    body: InviteBody,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
    current_user: User = Depends(require_auth),
) -> dict[str, Any]:
    result = await _provision_invite(db, store, current_user, body.email, body.role, body.name)
    temp_password = result.pop("temp_password")
    await db.commit()
    await _send_invite_email(store, result["email"], result["role"], result["token"], temp_password)
    return {"data": result}


class BulkInviteBody(BaseModel):
    csv: str


@router.post("/invite/bulk")
async def bulk_invite_users(
    body: BulkInviteBody,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
    current_user: User = Depends(require_auth),
) -> dict[str, Any]:
    """Invite many users from CSV text (columns: email[,role][,name]); one row per invite.

    Partial success: valid rows are committed; failures reported per-row in `errors`.
    """
    # ponytail: bcrypt per row, fine for low-volume invites; batch hashing if it ever matters.
    import csv as _csv
    import io

    reader = _csv.DictReader(io.StringIO(body.csv.strip()))
    invited: list[dict[str, Any]] = []
    errors: list[str] = []
    pending: list[tuple[str, str, str, str]] = []  # email, role, token, temp_password
    seen: set[str] = set()

    for i, row in enumerate(reader):
        email = (row.get("email") or "").strip().lower()
        role = (row.get("role") or "support").strip() or "support"
        name = (row.get("name") or "").strip()
        if not email:
            errors.append(f"Linha {i + 1}: email obrigatório")
            continue
        if email in seen:
            errors.append(f"Linha {i + 1}: email '{email}' duplicado no arquivo")
            continue
        seen.add(email)
        try:
            result = await _provision_invite(db, store, current_user, email, role, name)
        except HTTPException as exc:
            errors.append(f"Linha {i + 1}: {email} — {exc.detail}")
            continue
        pending.append((email, role, result["token"], result.pop("temp_password")))
        invited.append(result)

    await db.commit()
    for email, role, token, temp_password in pending:
        try:
            await _send_invite_email(store, email, role, token, temp_password)
        except Exception:
            pass

    return {"data": {"invited": len(invited), "invites": invited, "errors": errors}}


@router.get("/invites")
async def list_pending_invites(
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    from datetime import UTC, datetime

    now = datetime.now(UTC)
    result = await db.execute(
        select(InviteToken)
        .where(
            InviteToken.tenant_id == store.tenant_id,
            InviteToken.accepted_at.is_(None),
            InviteToken.expires_at > now,
        )
        .order_by(InviteToken.created_at.desc())
    )
    invites = result.scalars().all()
    return {
        "data": [
            {
                "id": str(inv.id),
                "email": inv.email,
                "role": inv.role,
                "expires_at": inv.expires_at.isoformat(),
                "created_at": inv.created_at.isoformat(),
            }
            for inv in invites
        ]
    }


@router.delete("/invites/{invite_id}")
async def revoke_invite(
    invite_id: str,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    try:
        iid = UUID(invite_id)
    except ValueError:
        raise HTTPException(status_code=422, detail="Invalid invite ID") from None
    invite = (
        await db.execute(
            select(InviteToken).where(
                InviteToken.id == iid,
                InviteToken.tenant_id == store.tenant_id,
            )
        )
    ).scalar_one_or_none()
    if not invite:
        raise HTTPException(status_code=404, detail="Invite not found")
    await db.delete(invite)
    await db.commit()
    return {"data": {"id": str(iid), "revoked": True}}


@router.get("/{user_id}")
async def get_user(
    user_id: str,
    store: Store = Depends(require_store),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    try:
        uid = UUID(user_id)
    except ValueError:
        raise HTTPException(status_code=422, detail="Invalid user ID") from None

    # Cross-tenant guard: target user must be member of current tenant
    membership = (
        await db.execute(
            select(TenantMember).where(
                TenantMember.user_id == uid,
                TenantMember.tenant_id == store.tenant_id,
            )
        )
    ).scalar_one_or_none()
    if not membership:
        raise HTTPException(status_code=404, detail="User not found")

    row = (await db.execute(select(User).where(User.id == uid))).scalar_one_or_none()
    if not row:
        raise HTTPException(status_code=404, detail="User not found")
    return {"data": _user_to_out(row)}


@router.post("")
async def create_user(
    body: UserCreate,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    from apps.api.src.domain.entitlements import check_user_limit

    await check_user_limit(db, store.tenant_id)
    existing = (await db.execute(select(User).where(User.email == body.email))).scalar_one_or_none()
    if existing:
        raise HTTPException(status_code=409, detail="Email already registered")

    user = User(
        id=uuid4(),
        name=body.name,
        email=body.email,
        hashed_password=bcrypt.hashpw(body.password.encode("utf-8"), bcrypt.gensalt()).decode(
            "utf-8"
        ),
        role=body.role,
        is_admin=False,  # tenant role comes from TenantMember, never the platform flag
        is_active=body.is_active,
        phone=body.phone,
    )
    db.add(user)
    db.add(
        TenantMember(
            id=uuid4(),
            tenant_id=store.tenant_id,
            user_id=user.id,
            role=body.role,
        )
    )
    await db.commit()
    return {"data": _user_to_out(user)}


@router.patch("/{user_id}")
async def update_user(
    user_id: str,
    body: UserUpdate,
    store: Store = Depends(require_store),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    try:
        uid = UUID(user_id)
    except ValueError:
        raise HTTPException(status_code=422, detail="Invalid user ID") from None

    # Cross-tenant guard: target user must be member of current tenant
    membership = (
        await db.execute(
            select(TenantMember).where(
                TenantMember.user_id == uid,
                TenantMember.tenant_id == store.tenant_id,
            )
        )
    ).scalar_one_or_none()
    if not membership:
        raise HTTPException(status_code=404, detail="User not found")

    row = (await db.execute(select(User).where(User.id == uid))).scalar_one_or_none()
    if not row:
        raise HTTPException(status_code=404, detail="User not found")

    if body.email and body.email != row.email:
        existing = (
            await db.execute(select(User).where(User.email == body.email))
        ).scalar_one_or_none()
        if existing:
            raise HTTPException(status_code=409, detail="Email already registered")
        row.email = body.email

    if body.name is not None:
        row.name = body.name
    if body.password:
        row.hashed_password = bcrypt.hashpw(body.password.encode("utf-8"), bcrypt.gensalt()).decode(
            "utf-8"
        )
    if body.role is not None:
        # Tenant-scoped role only — never grants the platform admin flag.
        row.role = body.role
    if body.is_active is not None:
        row.is_active = body.is_active
    if body.phone is not None:
        row.phone = body.phone

    await db.commit()
    return {"data": _user_to_out(row)}


@router.delete("/{user_id}")
async def delete_user(
    user_id: str,
    store: Store = Depends(require_store),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    """Soft-delete: set is_active=False."""
    try:
        uid = UUID(user_id)
    except ValueError:
        raise HTTPException(status_code=422, detail="Invalid user ID") from None

    # Cross-tenant guard: target user must be member of current tenant
    membership = (
        await db.execute(
            select(TenantMember).where(
                TenantMember.user_id == uid,
                TenantMember.tenant_id == store.tenant_id,
            )
        )
    ).scalar_one_or_none()
    if not membership:
        raise HTTPException(status_code=404, detail="User not found")

    row = (await db.execute(select(User).where(User.id == uid))).scalar_one_or_none()
    if not row:
        raise HTTPException(status_code=404, detail="User not found")

    row.is_active = False
    await db.commit()
    return {"data": _user_to_out(row)}


class PreferencesUpdate(BaseModel):
    preferences: dict[str, Any]


@router.get("/{user_id}/preferences")
async def get_preferences(
    user_id: str,
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    try:
        uid = UUID(user_id)
    except ValueError:
        raise HTTPException(status_code=422, detail="Invalid user ID") from None

    row = (await db.execute(select(User).where(User.id == uid))).scalar_one_or_none()
    if not row:
        raise HTTPException(status_code=404, detail="User not found")

    import json

    try:
        current_prefs = json.loads(row.preferences) if row.preferences else {}
    except ValueError:
        current_prefs = {}

    return {"data": current_prefs}


@router.patch("/{user_id}/preferences")
async def update_preferences(
    user_id: str,
    body: PreferencesUpdate,
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    try:
        uid = UUID(user_id)
    except ValueError:
        raise HTTPException(status_code=422, detail="Invalid user ID") from None

    row = (await db.execute(select(User).where(User.id == uid))).scalar_one_or_none()
    if not row:
        raise HTTPException(status_code=404, detail="User not found")

    import json

    try:
        current_prefs = json.loads(row.preferences) if row.preferences else {}
    except ValueError:
        current_prefs = {}

    current_prefs.update(body.preferences)
    row.preferences = json.dumps(current_prefs)
    await db.commit()
    return {"data": current_prefs}
