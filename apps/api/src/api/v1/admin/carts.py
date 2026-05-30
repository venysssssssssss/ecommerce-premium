from __future__ import annotations

from datetime import UTC, datetime, timedelta
from decimal import Decimal
from typing import Any
from urllib.parse import quote, urlparse
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from sqlalchemy import exists, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from apps.api.src.api.v1.dependencies.auth import require_permission, require_store
from apps.api.src.core.database import get_db
from apps.api.src.infrastructure.db.models import (
    Cart,
    CartItem,
    CheckoutSession,
    CustomerConsent,
    Store,
    User,
)

router = APIRouter()
ABANDONED_AFTER = timedelta(minutes=30)


def _now() -> datetime:
    return datetime.now(UTC)


def _safe_uuid(value: str) -> UUID:
    try:
        return UUID(value)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail="Carrinho não encontrado") from exc


def _aware(value: datetime) -> datetime:
    if value.tzinfo is None:
        return value.replace(tzinfo=UTC)
    return value


def _to_decimal(value: Decimal | int | float | str | None) -> Decimal:
    if value is None:
        return Decimal("0")
    if isinstance(value, Decimal):
        return value
    return Decimal(str(value))


def _format_brl(value: Decimal | int | float | str | None) -> str:
    amount = _to_decimal(value).quantize(Decimal("0.01"))
    formatted = f"{amount:,.2f}"
    return "R$ " + formatted.replace(",", "X").replace(".", ",").replace("X", ".")


def _digits(value: str) -> str:
    return "".join(ch for ch in value if ch.isdigit())


def _wa_me_url(phone: str, message: str) -> str:
    digits = _digits(phone)
    if not digits:
        raise HTTPException(status_code=400, detail="Cliente sem WhatsApp informado")
    return f"https://wa.me/{digits}?text={quote(message)}"


def _public_base_url(request: Request) -> str:
    origin = request.headers.get("origin", "").strip()
    if origin.startswith(("http://", "https://")):
        return origin.rstrip("/")

    referer = request.headers.get("referer", "").strip()
    parsed = urlparse(referer)
    if parsed.scheme in {"http", "https"} and parsed.netloc:
        return f"{parsed.scheme}://{parsed.netloc}"

    return str(request.base_url).rstrip("/")


def _cart_items_payload(items: list[CartItem]) -> list[dict[str, Any]]:
    return [
        {
            "id": str(item.id),
            "product_id": str(item.product_id) if item.product_id else None,
            "variant_id": str(item.variant_id) if item.variant_id else None,
            "product_name": item.product_name,
            "variant_name": item.variant_name,
            "sku": item.sku,
            "quantity": item.quantity,
            "unit_price": float(item.unit_price),
            "total_price": float(item.total_price),
            "image_url": item.image_url,
        }
        for item in items
    ]


def _recovery_message(
    *,
    store: Store,
    customer_name: str,
    cart: Cart,
    items: list[CartItem],
    checkout_url: str,
) -> str:
    greeting_name = customer_name if customer_name else "tudo bem"
    lines = [
        f"Olá, {greeting_name}! Aqui é da {store.name}.",
        "Seu carrinho ainda está reservado por aqui:",
    ]
    for item in items[:8]:
        lines.append(f"- {item.quantity}x {item.product_name} — {_format_brl(item.total_price)}")
    if len(items) > 8:
        lines.append(f"- +{len(items) - 8} itens")
    lines.extend(
        [
            f"Total: {_format_brl(cart.total)}",
            f"Para finalizar com segurança: {checkout_url}",
        ]
    )
    return "\n".join(lines)


async def _latest_checkout_session(db: AsyncSession, cart: Cart) -> CheckoutSession | None:
    result = await db.execute(
        select(CheckoutSession)
        .where(CheckoutSession.cart_id == cart.id)
        .order_by(CheckoutSession.created_at.desc())
    )
    return result.scalars().first()


async def _cart_customer(db: AsyncSession, cart: Cart) -> User | None:
    if not cart.customer_id:
        return None
    result = await db.execute(select(User).where(User.id == cart.customer_id))
    return result.scalar_one_or_none()


async def _latest_whatsapp_consent(
    db: AsyncSession,
    *,
    store: Store,
    user_id: UUID | None,
    email: str,
    phone: str,
) -> CustomerConsent | None:
    contact_filters = []
    if user_id:
        contact_filters.append(CustomerConsent.user_id == user_id)
    if email:
        contact_filters.append(CustomerConsent.email == email)
    if phone:
        contact_filters.append(CustomerConsent.phone == phone)
    if not contact_filters:
        return None

    result = await db.execute(
        select(CustomerConsent)
        .where(
            CustomerConsent.store_id == store.id,
            CustomerConsent.channel == "whatsapp",
            or_(*contact_filters),
        )
        .order_by(CustomerConsent.updated_at.desc(), CustomerConsent.created_at.desc())
    )
    return result.scalars().first()


async def _abandoned_cart_payload(
    *,
    db: AsyncSession,
    store: Store,
    cart: Cart,
    request: Request,
) -> dict[str, Any] | None:
    session = await _latest_checkout_session(db, cart)
    customer = await _cart_customer(db, cart)

    customer_name = (session.customer_name if session and session.customer_name else "") or (
        customer.name if customer else ""
    )
    customer_email = (session.customer_email if session and session.customer_email else "") or (
        customer.email if customer else ""
    )
    customer_phone = (session.customer_phone if session and session.customer_phone else "") or (
        customer.phone if customer else ""
    )
    source = (
        "checkout_session"
        if session and (session.customer_phone or session.customer_email)
        else "customer"
    )

    consent = await _latest_whatsapp_consent(
        db,
        store=store,
        user_id=cart.customer_id,
        email=customer_email,
        phone=customer_phone,
    )
    if consent is None or not consent.opted_in or not _digits(customer_phone):
        return None

    base_url = _public_base_url(request)
    checkout_url = f"{base_url}/checkout/{cart.id}?source=whatsapp"
    items = list(cart.items)
    message = _recovery_message(
        store=store,
        customer_name=customer_name,
        cart=cart,
        items=items,
        checkout_url=checkout_url,
    )
    updated_at = _aware(cart.updated_at)
    return {
        "id": str(cart.id),
        "subtotal": float(cart.subtotal),
        "discount": float(cart.discount),
        "shipping_cost": float(cart.shipping_cost),
        "total": float(cart.total),
        "item_count": sum(item.quantity for item in items),
        "items": _cart_items_payload(items),
        "customer": {
            "name": customer_name,
            "email": customer_email,
            "phone": customer_phone,
            "source": source,
            "whatsapp_opt_in": True,
        },
        "checkout_url": checkout_url,
        "message": message,
        "whatsapp_url": _wa_me_url(customer_phone, message),
        "updated_at": updated_at.isoformat(),
        "abandoned_minutes": int((_now() - updated_at).total_seconds() // 60),
        "contacted_at": cart.recovery_contacted_at.isoformat()
        if cart.recovery_contacted_at
        else None,
    }


@router.get("/carts/abandoned", dependencies=[Depends(require_permission("manage_orders"))])
async def list_abandoned_carts(
    request: Request,
    include_contacted: bool = Query(False),
    limit: int = Query(50, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    cutoff = _now() - ABANDONED_AFTER
    filters = [
        Cart.store_id == store.id,
        exists().where(CartItem.cart_id == Cart.id),
    ]
    if include_contacted:
        filters.append(or_(Cart.updated_at < cutoff, Cart.recovery_contacted_at.is_not(None)))
    else:
        filters.extend([Cart.updated_at < cutoff, Cart.recovery_contacted_at.is_(None)])

    result = await db.execute(
        select(Cart)
        .options(selectinload(Cart.items))
        .where(*filters)
        .order_by(Cart.updated_at.desc())
        .limit(limit)
    )
    carts = list(result.scalars().all())

    payloads: list[dict[str, Any]] = []
    for cart in carts:
        payload = await _abandoned_cart_payload(db=db, store=store, cart=cart, request=request)
        if payload is not None:
            payloads.append(payload)
    return {"data": payloads}


@router.patch(
    "/carts/abandoned/{cart_id}/contacted",
    dependencies=[Depends(require_permission("manage_orders"))],
)
async def mark_abandoned_cart_contacted(
    cart_id: str,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    result = await db.execute(
        select(Cart).where(Cart.id == _safe_uuid(cart_id), Cart.store_id == store.id)
    )
    cart = result.scalar_one_or_none()
    if cart is None:
        raise HTTPException(status_code=404, detail="Carrinho não encontrado")

    if cart.recovery_contacted_at is None:
        original_updated_at = cart.updated_at
        cart.recovery_contacted_at = _now()
        cart.recovery_contact_count = (cart.recovery_contact_count or 0) + 1
        # Marcar contato não deve renovar a atividade do carrinho; caso contrário
        # ele deixa de ser considerado abandonado e o histórico some do filtro.
        cart.updated_at = original_updated_at
        await db.commit()
        await db.refresh(cart)

    return {
        "data": {
            "id": str(cart.id),
            "contacted_at": cart.recovery_contacted_at.isoformat()
            if cart.recovery_contacted_at
            else None,
            "contact_count": cart.recovery_contact_count,
        }
    }
