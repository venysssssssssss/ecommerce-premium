from __future__ import annotations

from uuid import UUID, uuid4

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from apps.api.src.domain.commerce_events import emit_commerce_event
from apps.api.src.infrastructure.db.models import CustomerConsent, Store, User


async def upsert_whatsapp_consent(
    db: AsyncSession,
    *,
    store: Store,
    opted_in: bool,
    source: str,
    user: User | None = None,
    email: str = "",
    phone: str = "",
    ip_address: str = "",
    request_id: str = "",
) -> CustomerConsent:
    normalized_email = (email or user.email if user else email or "").strip().lower()
    normalized_phone = phone or (user.phone if user else "")

    query = select(CustomerConsent).where(
        CustomerConsent.store_id == store.id,
        CustomerConsent.channel == "whatsapp",
    )
    if user is not None:
        query = query.where(CustomerConsent.user_id == user.id)
    elif normalized_email:
        query = query.where(CustomerConsent.email == normalized_email)
    else:
        query = query.where(CustomerConsent.phone == normalized_phone)

    consent = (await db.execute(query)).scalar_one_or_none()
    if consent is None:
        consent = CustomerConsent(
            id=uuid4(),
            store_id=store.id,
            user_id=user.id if user else None,
            email=normalized_email,
            phone=normalized_phone,
            channel="whatsapp",
        )
        db.add(consent)

    consent.opted_in = opted_in
    consent.source = source
    consent.ip_address = ip_address
    consent.request_id = request_id
    if normalized_email:
        consent.email = normalized_email
    if normalized_phone:
        consent.phone = normalized_phone
    if opted_in:
        await emit_commerce_event(
            db,
            event="customer.whatsapp_opt_in",
            store_id=store.id,
            tenant_id=store.tenant_id,
            aggregate_type="customer_consent",
            aggregate_id=consent.id,
            payload={"source": source, "has_user": user is not None},
        )
    return consent


async def get_whatsapp_consent(
    db: AsyncSession,
    *,
    store_id: UUID,
    user_id: UUID | None = None,
    email: str = "",
) -> CustomerConsent | None:
    query = select(CustomerConsent).where(
        CustomerConsent.store_id == store_id,
        CustomerConsent.channel == "whatsapp",
    )
    if user_id is not None:
        query = query.where(CustomerConsent.user_id == user_id)
    elif email:
        query = query.where(CustomerConsent.email == email.strip().lower())
    else:
        return None
    return (await db.execute(query)).scalar_one_or_none()


async def has_whatsapp_opt_in(
    db: AsyncSession,
    *,
    store_id: UUID,
    user_id: UUID | None = None,
    email: str = "",
) -> bool:
    consent = await get_whatsapp_consent(db, store_id=store_id, user_id=user_id, email=email)
    return bool(consent and consent.opted_in)
