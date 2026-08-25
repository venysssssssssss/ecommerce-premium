"""Tenant info + CRUD for SaaS admin panel."""

from __future__ import annotations

import json
import random
import re
import secrets
from datetime import UTC, datetime
from typing import Any
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import joinedload

from apps.api.src.api.v1.dependencies.auth import require_auth
from apps.api.src.api.v1.dependencies.tenant import (
    get_effective_role,
    require_store_access,
    require_tenant_owner,
)
from apps.api.src.api.v1.schemas.tenant import TenantCreate, TenantUpdate
from apps.api.src.core.database import get_db
from apps.api.src.domain.plans import TRIAL_LIMITS, ensure_default_plans
from apps.api.src.infrastructure.db.models import (
    AuditLog,
    Order,
    Product,
    Store,
    Subscription,
    Tenant,
    TenantMember,
    User,
)

router = APIRouter(dependencies=[Depends(require_auth)])


# ── helpers ──────────────────────────────────────────────────

def _slugify(name: str) -> str:
    return re.sub(r'[^a-z0-9]+', '-', name.lower()).strip('-')


async def _unique_slug(base_slug: str, db: AsyncSession, exclude_id: str | None = None) -> str:
    """Return *base_slug* if available, otherwise append random 4-digit suffix."""
    q = select(Tenant.id).where(Tenant.slug == base_slug)
    if exclude_id:
        q = q.where(Tenant.id != exclude_id)
    exists = (await db.execute(q)).scalar_one_or_none()
    if exists is None:
        return base_slug
    for _ in range(20):
        candidate = f"{base_slug}-{random.randint(1000, 9999)}"
        check = select(Tenant.id).where(Tenant.slug == candidate)
        if (await db.execute(check)).scalar_one_or_none() is None:
            return candidate
    raise HTTPException(status_code=409, detail="Could not generate unique slug")


async def _tenant_usage(tenant_id: Any, db: AsyncSession) -> dict[str, int]:
    """Compute usage stats across all stores in a tenant."""
    month_start = datetime.now(UTC).replace(day=1, hour=0, minute=0, second=0, microsecond=0)

    store_ids_q = select(Store.id).where(Store.tenant_id == tenant_id, Store.is_active.is_(True))

    products_count = (
        await db.execute(
            select(func.count(Product.id)).where(Product.store_id.in_(store_ids_q))
        )
    ).scalar() or 0

    orders_count = (
        await db.execute(
            select(func.count(Order.id)).where(
                Order.store_id.in_(store_ids_q),
                Order.created_at >= month_start,
            )
        )
    ).scalar() or 0

    members_count = (
        await db.execute(
            select(func.count(TenantMember.id)).where(TenantMember.tenant_id == tenant_id)
        )
    ).scalar() or 0

    stores_count = (
        await db.execute(
            select(func.count(Store.id)).where(
                Store.tenant_id == tenant_id,
                Store.is_active.is_(True),
            )
        )
    ).scalar() or 0

    return {
        "products": products_count,
        "orders_this_month": orders_count,
        "members": members_count,
        "stores": stores_count,
    }


# ── existing GET /tenant ─────────────────────────────────────

@router.get("/tenant")
async def get_tenant_info(
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store_access),
    current_user: User = Depends(require_auth),
) -> dict[str, Any]:
    await ensure_default_plans(db)
    tenant = (await db.execute(select(Tenant).where(Tenant.id == store.tenant_id))).scalar_one()

    subscription = (
        await db.execute(
            select(Subscription)
            .options(joinedload(Subscription.plan))
            .where(
                Subscription.tenant_id == tenant.id,
                Subscription.status.in_(["active", "trialing", "past_due"]),
            )
            .order_by(Subscription.created_at.desc())
            .limit(1)
        )
    ).scalar_one_or_none()

    plan_name = "Starter"
    plan_slug = "starter"
    features: dict[str, Any] = {}
    limits: dict[str, int] = {
        "max_products": 100,
        "max_stores": 1,
        "max_users": 3,
        "max_orders_month": 500,
    }

    if subscription and subscription.plan:
        plan_name = subscription.plan.name
        plan_slug = subscription.plan.slug
        try:
            features = json.loads(subscription.plan.features) if subscription.plan.features else {}
            limits = {
                "max_products": features.get("max_products", 100),
                "max_stores": features.get("max_stores", 1),
                "max_users": features.get("max_users", 3),
                "max_orders_month": features.get("max_orders_month", 500),
            }
        except json.JSONDecodeError:
            pass

    if subscription and subscription.status == "trialing":
        limits = {**limits, **TRIAL_LIMITS}
        features = {**features, **TRIAL_LIMITS}

    products_count = (
        await db.execute(select(func.count(Product.id)).where(Product.store_id == store.id))
    ).scalar() or 0

    month_start = datetime.now(UTC).replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    orders_count = (
        await db.execute(
            select(func.count(Order.id)).where(
                Order.store_id == store.id,
                Order.created_at >= month_start,
            )
        )
    ).scalar() or 0

    members_count = (
        await db.execute(
            select(func.count(TenantMember.id)).where(TenantMember.tenant_id == tenant.id)
        )
    ).scalar() or 0

    stores_count = (
        await db.execute(
            select(func.count(Store.id)).where(
                Store.tenant_id == tenant.id,
                Store.is_active.is_(True),
            )
        )
    ).scalar() or 0

    effective_role = await get_effective_role(current_user, store, db)

    return {
        "data": {
            "id": str(tenant.id),
            "name": tenant.name,
            "slug": tenant.slug,
            "plan": plan_name,
            "plan_slug": plan_slug,
            "subscription_status": subscription.status if subscription else "none",
            "subscription_ends_at": (
                subscription.ends_at.isoformat() if subscription and subscription.ends_at else None
            ),
            "features": features,
            "role": effective_role,
            "usage": {
                "products": products_count,
                "orders_this_month": orders_count,
                "users": members_count,
                "stores": stores_count,
            },
            "limits": limits,
        }
    }


# ── Onboarding progress (server-side persistence) ─────────────


class OnboardingProgressUpdate(BaseModel):
    step: int | None = None
    data: dict[str, Any] | None = None
    completed: bool | None = None


def _read_tenant_settings(tenant: Tenant) -> dict[str, Any]:
    try:
        return json.loads(tenant.settings) if tenant.settings else {}
    except json.JSONDecodeError:
        return {}


def _default_onboarding() -> dict[str, Any]:
    return {"step": 0, "data": {}, "completed": False, "updated_at": None}


@router.get("/tenant/onboarding-progress")
async def get_onboarding_progress(
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store_access),
) -> dict[str, Any]:
    tenant = (await db.execute(select(Tenant).where(Tenant.id == store.tenant_id))).scalar_one()
    settings = _read_tenant_settings(tenant)
    return {"data": settings.get("onboarding", _default_onboarding())}


@router.patch("/tenant/onboarding-progress")
async def update_onboarding_progress(
    body: OnboardingProgressUpdate,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store_access),
) -> dict[str, Any]:
    tenant = (await db.execute(select(Tenant).where(Tenant.id == store.tenant_id))).scalar_one()
    settings = _read_tenant_settings(tenant)
    progress = settings.get("onboarding", _default_onboarding())

    if body.step is not None:
        progress["step"] = body.step
    if body.data is not None:
        progress["data"] = {**progress.get("data", {}), **body.data}
    if body.completed is not None:
        progress["completed"] = body.completed
    progress["updated_at"] = datetime.now(UTC).isoformat()

    settings["onboarding"] = progress
    tenant.settings = json.dumps(settings)
    await db.commit()
    return {"data": progress}


# ── POST /tenants ─────────────────────────────────────────────

@router.post("/tenants", status_code=201)
async def create_tenant(
    body: TenantCreate,
    request: Request,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_auth),
) -> dict[str, Any]:
    slug = body.slug.strip() if body.slug else _slugify(body.name)
    slug = await _unique_slug(slug, db)

    tenant = Tenant(
        id=uuid4(),
        name=body.name.strip(),
        slug=slug,
    )
    db.add(tenant)

    # creator becomes owner
    db.add(TenantMember(
        id=uuid4(),
        tenant_id=tenant.id,
        user_id=current_user.id,
        role="owner",
    ))

    db.add(AuditLog(
        store_id=None,
        user_id=current_user.id,
        action="tenant.created",
        entity_type="tenant",
        entity_id=str(tenant.id),
        changes=json.dumps({"name": body.name, "slug": slug}),
        ip_address=request.client.host if request.client else "",
    ))

    await db.flush()

    usage = await _tenant_usage(tenant.id, db)

    await db.commit()

    return {
        "data": {
            "id": str(tenant.id),
            "name": tenant.name,
            "slug": tenant.slug,
            "is_active": tenant.is_active,
            "created_at": tenant.created_at.isoformat(),
            "settings": {},
            "stripe_customer_id": tenant.stripe_customer_id,
            "subscription": None,
            "stores": [],
            "members": [
                {
                    "user_id": str(current_user.id),
                    "name": current_user.name,
                    "email": current_user.email,
                    "role": "owner",
                }
            ],
            "stores_count": 0,
            "members_count": 1,
            "usage": usage,
        }
    }


# ── GET /tenants/{tenant_id} ─────────────────────────────────

@router.get("/tenants/{tenant_id}")
async def get_tenant_detail(
    tenant_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_auth),
) -> dict[str, Any]:
    tenant = (
        await db.execute(
            select(Tenant)
            .options(joinedload(Tenant.stores), joinedload(Tenant.members))
            .where(Tenant.id == tenant_id)
        )
    ).unique().scalar_one_or_none()

    if tenant is None:
        raise HTTPException(status_code=404, detail="Tenant not found")

    # access check: admin or member
    if not current_user.is_platform_admin:
        is_member = any(m.user_id == current_user.id for m in tenant.members)
        if not is_member:
            raise HTTPException(status_code=403, detail="No access to this tenant")

    # active subscription
    subscription_row = (
        await db.execute(
            select(Subscription)
            .options(joinedload(Subscription.plan))
            .where(
                Subscription.tenant_id == tenant.id,
                Subscription.status.in_(["active", "trialing", "past_due"]),
            )
            .order_by(Subscription.created_at.desc())
            .limit(1)
        )
    ).scalar_one_or_none()

    sub_data = None
    if subscription_row:
        sub_data = {
            "id": str(subscription_row.id),
            "status": subscription_row.status,
            "plan": subscription_row.plan.name if subscription_row.plan else None,
            "plan_slug": subscription_row.plan.slug if subscription_row.plan else None,
            "ends_at": subscription_row.ends_at.isoformat() if subscription_row.ends_at else None,
        }

    # join user info for members
    member_user_ids = [m.user_id for m in tenant.members]
    users_map: dict[str, User] = {}
    if member_user_ids:
        users = (
            await db.execute(select(User).where(User.id.in_(member_user_ids)))
        ).scalars().all()
        users_map = {str(u.id): u for u in users}

    members_out = []
    for m in tenant.members:
        u = users_map.get(str(m.user_id))
        members_out.append({
            "user_id": str(m.user_id),
            "role": m.role,
            "name": u.name if u else "",
            "email": u.email if u else "",
            "joined_at": m.created_at.isoformat(),
        })

    stores_out = [
        {
            "id": str(s.id),
            "name": s.name,
            "slug": s.slug,
            "is_active": s.is_active,
            "created_at": s.created_at.isoformat(),
        }
        for s in tenant.stores
    ]

    settings: dict[str, Any] = {}
    try:
        settings = json.loads(tenant.settings) if tenant.settings else {}
    except json.JSONDecodeError:
        pass

    usage = await _tenant_usage(tenant.id, db)

    return {
        "data": {
            "id": str(tenant.id),
            "name": tenant.name,
            "slug": tenant.slug,
            "is_active": tenant.is_active,
            "created_at": tenant.created_at.isoformat(),
            "settings": settings,
            "stripe_customer_id": tenant.stripe_customer_id,
            "subscription": sub_data,
            "stores": stores_out,
            "members": members_out,
            "stores_count": len([s for s in tenant.stores if s.is_active]),
            "members_count": len(tenant.members),
            "usage": usage,
        }
    }


# ── PATCH /tenants/{tenant_id} ───────────────────────────────

@router.patch("/tenants/{tenant_id}")
async def update_tenant(
    tenant_id: str,
    body: TenantUpdate,
    request: Request,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_tenant_owner),
) -> dict[str, Any]:
    tenant = (
        await db.execute(select(Tenant).where(Tenant.id == tenant_id))
    ).scalar_one_or_none()

    if tenant is None:
        raise HTTPException(status_code=404, detail="Tenant not found")

    changed_fields: list[str] = []

    if body.name is not None and body.name != tenant.name:
        tenant.name = body.name.strip()
        changed_fields.append("name")

    if body.slug is not None and body.slug != tenant.slug:
        # validate uniqueness
        exists = (
            await db.execute(
                select(Tenant.id).where(Tenant.slug == body.slug, Tenant.id != tenant.id)
            )
        ).scalar_one_or_none()
        if exists is not None:
            raise HTTPException(status_code=409, detail="Slug already in use")
        tenant.slug = body.slug
        changed_fields.append("slug")

    if body.settings is not None:
        tenant.settings = json.dumps(body.settings)
        changed_fields.append("settings")

    if changed_fields:
        db.add(AuditLog(
            store_id=None,
            user_id=current_user.id,
            action="tenant.updated",
            entity_type="tenant",
            entity_id=str(tenant.id),
            changes=json.dumps({"fields": changed_fields}),
            ip_address=request.client.host if request.client else "",
        ))

    await db.commit()
    await db.refresh(tenant)

    settings: dict[str, Any] = {}
    try:
        settings = json.loads(tenant.settings) if tenant.settings else {}
    except json.JSONDecodeError:
        pass

    usage = await _tenant_usage(tenant.id, db)

    return {
        "data": {
            "id": str(tenant.id),
            "name": tenant.name,
            "slug": tenant.slug,
            "is_active": tenant.is_active,
            "created_at": tenant.created_at.isoformat(),
            "settings": settings,
            "usage": usage,
        }
    }


# ── DELETE /tenants/{tenant_id} ──────────────────────────────

@router.delete("/tenants/{tenant_id}")
async def delete_tenant(
    tenant_id: str,
    request: Request,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_tenant_owner),
) -> dict[str, Any]:
    tenant = (
        await db.execute(select(Tenant).where(Tenant.id == tenant_id, Tenant.is_active.is_(True)))
    ).scalar_one_or_none()

    if tenant is None:
        raise HTTPException(status_code=404, detail="Tenant not found")

    # cannot delete if user's only active tenant
    user_tenant_count = (
        await db.execute(
            select(func.count(TenantMember.id)).where(
                TenantMember.user_id == current_user.id,
            ).where(
                TenantMember.tenant_id.in_(
                    select(Tenant.id).where(Tenant.is_active.is_(True))
                )
            )
        )
    ).scalar() or 0

    if user_tenant_count <= 1:
        raise HTTPException(
            status_code=400,
            detail="Cannot delete your only active tenant",
        )

    # soft-delete tenant
    tenant.is_active = False

    # deactivate all stores
    stores = (
        await db.execute(
            select(Store).where(Store.tenant_id == tenant.id, Store.is_active.is_(True))
        )
    ).scalars().all()
    for s in stores:
        s.is_active = False

    # cancel active subscriptions
    active_subs = (
        await db.execute(
            select(Subscription).where(
                Subscription.tenant_id == tenant.id,
                Subscription.status.in_(["active", "trialing", "past_due"]),
            )
        )
    ).scalars().all()
    for sub in active_subs:
        sub.status = "cancelled"

    db.add(AuditLog(
        store_id=None,
        user_id=current_user.id,
        action="tenant.deleted",
        entity_type="tenant",
        entity_id=str(tenant.id),
        changes=json.dumps({
            "stores_deactivated": [str(s.id) for s in stores],
            "subscriptions_cancelled": [str(s.id) for s in active_subs],
        }),
        ip_address=request.client.host if request.client else "",
    ))

    await db.commit()

    return {"data": {"id": str(tenant.id), "deleted": True}}


# ── Ownership Transfer ───────────────────────────────────────

class TransferOwnershipRequest(BaseModel):
    new_owner_id: str


class ConfirmTransferRequest(BaseModel):
    token: str


@router.post("/tenants/{tenant_id}/transfer-ownership")
async def transfer_ownership(
    tenant_id: str,
    body: TransferOwnershipRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_tenant_owner),
) -> dict[str, Any]:
    from datetime import timedelta

    # Validate tenant exists
    tenant = (
        await db.execute(select(Tenant).where(Tenant.id == tenant_id, Tenant.is_active.is_(True)))
    ).scalar_one_or_none()

    if tenant is None:
        raise HTTPException(status_code=404, detail="Tenant not found")

    # Verify target user is a member of the tenant
    member = (
        await db.execute(
            select(TenantMember).where(
                TenantMember.tenant_id == tenant.id,
                TenantMember.user_id == body.new_owner_id,
            )
        )
    ).scalar_one_or_none()

    if member is None:
        raise HTTPException(status_code=400, detail="Target user is not a member of this tenant")

    if str(member.user_id) == str(current_user.id):
        raise HTTPException(status_code=400, detail="Cannot transfer ownership to yourself")

    # Generate token
    token = secrets.token_urlsafe(32)
    expires_at = datetime.now(UTC) + timedelta(hours=1)

    # Save to settings
    settings = json.loads(tenant.settings) if tenant.settings else {}
    settings["ownership_transfer"] = {
        "new_owner_id": str(body.new_owner_id),
        "token": token,
        "expires_at": expires_at.isoformat()
    }
    tenant.settings = json.dumps(settings)
    await db.commit()

    # Send email
    from apps.api.src.core.config import settings as app_settings
    from apps.api.src.domain.notifications.channels import EmailChannel

    email_channel = EmailChannel()
    confirm_url = f"{app_settings.admin_app_url}/configuracoes?confirm_transfer_token={token}"
    email_body = (
        f"Olá!\n\nVocê solicitou a transferência de propriedade do inquilino '{tenant.name}'.\n"
        f"Esta ação é irreversível e dará controle total ao novo proprietário.\n\n"
        f"Para confirmar a transferência, clique no link abaixo (válido por 1 hora):\n\n"
        f"{confirm_url}\n\nSe você não solicitou isso, ignore este e-mail."
    )
    await email_channel.send(
        to=current_user.email,
        subject=f"Confirme a transferência de propriedade - {tenant.name}",
        body=email_body,
    )

    return {
        "data": {
            "message": "E-mail de confirmação enviado.",
            "expires_at": expires_at.isoformat()
        }
    }


@router.post("/tenants/{tenant_id}/confirm-transfer")
async def confirm_transfer(
    tenant_id: str,
    body: ConfirmTransferRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_tenant_owner),
) -> dict[str, Any]:
    # Validate tenant exists
    tenant = (
        await db.execute(select(Tenant).where(Tenant.id == tenant_id, Tenant.is_active.is_(True)))
    ).scalar_one_or_none()

    if tenant is None:
        raise HTTPException(status_code=404, detail="Tenant not found")

    settings = json.loads(tenant.settings) if tenant.settings else {}
    transfer_data = settings.get("ownership_transfer")

    if not transfer_data or transfer_data.get("token") != body.token:
        raise HTTPException(status_code=400, detail="Token inválido ou inexistente")

    expires_at = datetime.fromisoformat(transfer_data["expires_at"])
    if datetime.now(UTC) > expires_at:
        # Clear token if expired
        del settings["ownership_transfer"]
        tenant.settings = json.dumps(settings)
        await db.commit()
        raise HTTPException(status_code=400, detail="Token expirado")

    new_owner_id = transfer_data["new_owner_id"]

    # Swap roles
    new_owner_member = (
        await db.execute(
            select(TenantMember).where(
                TenantMember.tenant_id == tenant.id,
                TenantMember.user_id == new_owner_id,
            )
        )
    ).scalar_one_or_none()

    current_owner_member = (
        await db.execute(
            select(TenantMember).where(
                TenantMember.tenant_id == tenant.id,
                TenantMember.user_id == current_user.id,
            )
        )
    ).scalar_one_or_none()

    if not new_owner_member or not current_owner_member:
        raise HTTPException(status_code=400, detail="Membros inválidos para a transferência")

    # Swap roles
    old_role = new_owner_member.role
    new_owner_member.role = "owner"
    current_owner_member.role = old_role

    # Clear transfer pending
    del settings["ownership_transfer"]
    tenant.settings = json.dumps(settings)

    # Audit log
    db.add(AuditLog(
        store_id=None,
        user_id=current_user.id,
        action="tenant.ownership_transferred",
        entity_type="tenant",
        entity_id=str(tenant.id),
        changes=json.dumps({
            "old_owner": str(current_user.id),
            "new_owner": str(new_owner_id),
        }),
        ip_address=request.client.host if request.client else "",
    ))

    await db.commit()

    return {
        "data": {
            "success": True,
            "message": "Propriedade do inquilino transferida com sucesso."
        }
    }
