"""Customer self-service — profile, password, address book (S2.3.3a).

All routes require an authenticated customer (storefront login).
"""

from __future__ import annotations

from typing import Any
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from apps.api.src.api.v1.auth import hash_password, verify_password
from apps.api.src.api.v1.dependencies.auth import get_current_user, require_public_store
from apps.api.src.core.database import get_db
from apps.api.src.domain.customers.consent import get_whatsapp_consent, upsert_whatsapp_consent
from apps.api.src.infrastructure.db.models import CustomerAddress, Store, User

router = APIRouter()


async def _require_customer(current_user: User | None) -> User:
    if current_user is None:
        raise HTTPException(status_code=401, detail="Authentication required")
    return current_user


# ---- Profile ----


class ProfileUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=255)
    phone: str | None = Field(default=None, max_length=20)


@router.get("/profile")
async def get_profile(
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_public_store),
    current_user: User | None = Depends(get_current_user),
) -> dict[str, Any]:
    user = await _require_customer(current_user)
    consent = await get_whatsapp_consent(db, store_id=store.id, user_id=user.id)
    return {
        "data": {
            "id": str(user.id),
            "name": user.name,
            "email": user.email,
            "phone": user.phone,
            "whatsapp_opt_in": bool(consent and consent.opted_in),
        }
    }


@router.patch("/profile")
async def update_profile(
    body: ProfileUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User | None = Depends(get_current_user),
) -> dict[str, Any]:
    user = await _require_customer(current_user)
    if body.name is not None:
        user.name = body.name
    if body.phone is not None:
        user.phone = body.phone
    await db.commit()
    await db.refresh(user)
    return {
        "data": {"id": str(user.id), "name": user.name, "email": user.email, "phone": user.phone}
    }


class WhatsAppConsentUpdate(BaseModel):
    opted_in: bool


@router.get("/whatsapp-consent")
async def get_whatsapp_consent_status(
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_public_store),
    current_user: User | None = Depends(get_current_user),
) -> dict[str, Any]:
    user = await _require_customer(current_user)
    consent = await get_whatsapp_consent(db, store_id=store.id, user_id=user.id)
    return {
        "data": {
            "channel": "whatsapp",
            "opted_in": bool(consent and consent.opted_in),
            "source": consent.source if consent else "",
            "updated_at": consent.updated_at.isoformat() if consent else None,
        }
    }


@router.patch("/whatsapp-consent")
async def update_whatsapp_consent_status(
    body: WhatsAppConsentUpdate,
    request: Request,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_public_store),
    current_user: User | None = Depends(get_current_user),
) -> dict[str, Any]:
    user = await _require_customer(current_user)
    consent = await upsert_whatsapp_consent(
        db,
        store=store,
        user=user,
        opted_in=body.opted_in,
        source="profile",
        email=user.email,
        phone=user.phone,
        ip_address=request.client.host if request.client else "",
        request_id=request.headers.get("x-request-id", ""),
    )
    await db.commit()
    await db.refresh(consent)
    return {
        "data": {
            "channel": "whatsapp",
            "opted_in": consent.opted_in,
            "source": consent.source,
            "updated_at": consent.updated_at.isoformat(),
        }
    }


# ---- Password ----


class PasswordChange(BaseModel):
    current_password: str
    new_password: str = Field(min_length=8, max_length=128)


@router.post("/change-password")
async def change_password(
    body: PasswordChange,
    db: AsyncSession = Depends(get_db),
    current_user: User | None = Depends(get_current_user),
) -> dict[str, Any]:
    user = await _require_customer(current_user)
    if not verify_password(body.current_password, user.hashed_password):
        raise HTTPException(status_code=400, detail="Senha atual incorreta")
    user.hashed_password = hash_password(body.new_password)
    await db.commit()
    return {"data": {"status": "ok"}}


# ---- Address book ----


class AddressBody(BaseModel):
    label: str = ""
    recipient_name: str = ""
    recipient_phone: str = ""
    zip_code: str = ""
    street: str = ""
    number: str = ""
    complement: str = ""
    neighborhood: str = ""
    city: str = ""
    state: str = ""
    is_default: bool = False


def _addr_out(a: CustomerAddress) -> dict[str, Any]:
    return {
        "id": str(a.id),
        "label": a.label,
        "recipient_name": a.recipient_name,
        "recipient_phone": a.recipient_phone,
        "zip_code": a.zip_code,
        "street": a.street,
        "number": a.number,
        "complement": a.complement,
        "neighborhood": a.neighborhood,
        "city": a.city,
        "state": a.state,
        "is_default": a.is_default,
    }


async def _clear_defaults(db: AsyncSession, user_id: UUID) -> None:
    await db.execute(
        update(CustomerAddress)
        .where(CustomerAddress.user_id == user_id)
        .values(is_default=False)
    )


@router.get("/addresses")
async def list_addresses(
    db: AsyncSession = Depends(get_db),
    current_user: User | None = Depends(get_current_user),
) -> dict[str, Any]:
    user = await _require_customer(current_user)
    rows = (
        await db.execute(
            select(CustomerAddress)
            .where(CustomerAddress.user_id == user.id)
            .order_by(CustomerAddress.is_default.desc(), CustomerAddress.created_at.desc())
        )
    ).scalars().all()
    return {"data": [_addr_out(a) for a in rows]}


@router.post("/addresses", status_code=201)
async def create_address(
    body: AddressBody,
    db: AsyncSession = Depends(get_db),
    current_user: User | None = Depends(get_current_user),
) -> dict[str, Any]:
    user = await _require_customer(current_user)
    if body.is_default:
        await _clear_defaults(db, user.id)
    addr = CustomerAddress(id=uuid4(), user_id=user.id, **body.model_dump())
    db.add(addr)
    await db.commit()
    await db.refresh(addr)
    return {"data": _addr_out(addr)}


async def _get_owned_address(db: AsyncSession, address_id: str, user_id: UUID) -> CustomerAddress:
    try:
        aid = UUID(address_id)
    except ValueError:
        raise HTTPException(status_code=422, detail="Invalid address id") from None
    addr = (
        await db.execute(
            select(CustomerAddress).where(
                CustomerAddress.id == aid, CustomerAddress.user_id == user_id
            )
        )
    ).scalar_one_or_none()
    if not addr:
        raise HTTPException(status_code=404, detail="Address not found")
    return addr


@router.patch("/addresses/{address_id}")
async def update_address(
    address_id: str,
    body: AddressBody,
    db: AsyncSession = Depends(get_db),
    current_user: User | None = Depends(get_current_user),
) -> dict[str, Any]:
    user = await _require_customer(current_user)
    addr = await _get_owned_address(db, address_id, user.id)
    if body.is_default:
        await _clear_defaults(db, user.id)
    for key, value in body.model_dump().items():
        setattr(addr, key, value)
    await db.commit()
    await db.refresh(addr)
    return {"data": _addr_out(addr)}


@router.delete("/addresses/{address_id}")
async def delete_address(
    address_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User | None = Depends(get_current_user),
) -> dict[str, Any]:
    user = await _require_customer(current_user)
    addr = await _get_owned_address(db, address_id, user.id)
    await db.delete(addr)
    await db.commit()
    return {"data": {"status": "deleted"}}
