from __future__ import annotations

import json
import secrets
from datetime import UTC, datetime, timedelta
from decimal import Decimal
from typing import Any
from urllib.parse import quote, urlparse
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from apps.api.src.api.v1.dependencies.auth import require_public_store
from apps.api.src.core.database import get_db
from apps.api.src.domain.commerce_events import emit_commerce_event
from apps.api.src.infrastructure.db.models import Cart, CartItem, CartShareToken, Store

router = APIRouter()

SHARED_CART_TTL = timedelta(days=7)


class ShareCartRequest(BaseModel):
    source: str = "whatsapp"


def _now() -> datetime:
    return datetime.now(UTC)


def _safe_uuid(value: str) -> UUID:
    try:
        return UUID(value)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail="Cart not found") from exc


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


def _whatsapp_config(store: Store) -> tuple[bool, str]:
    try:
        settings = json.loads(store.settings) if store.settings else {}
    except json.JSONDecodeError:
        settings = {}

    merch_whatsapp = settings.get("merch", {}).get("whatsapp", {})
    enabled = bool(settings.get("whatsapp_enabled") or merch_whatsapp.get("enabled"))
    number = str(settings.get("whatsapp_number") or merch_whatsapp.get("number") or "")
    return enabled, number


def _whatsapp_digits(number: str) -> str:
    return "".join(ch for ch in number if ch.isdigit())


def _cart_to_snapshot(cart: Cart, items: list[CartItem]) -> dict[str, Any]:
    return {
        "id": str(cart.id),
        "session_id": cart.session_id,
        "customer_id": str(cart.customer_id) if cart.customer_id else None,
        "subtotal": float(cart.subtotal),
        "discount": float(cart.discount),
        "shipping_cost": float(cart.shipping_cost),
        "total": float(cart.total),
        "coupon_code": cart.coupon_code or None,
        "item_count": sum(item.quantity for item in items),
        "items": [
            {
                "id": str(item.id),
                "variant_id": str(item.variant_id) if item.variant_id else None,
                "product_id": str(item.product_id) if item.product_id else None,
                "product_name": item.product_name,
                "variant_name": item.variant_name,
                "sku": item.sku,
                "quantity": item.quantity,
                "unit_price": float(item.unit_price),
                "total_price": float(item.total_price),
                "image_url": item.image_url,
            }
            for item in items
        ],
        "created_at": cart.created_at.isoformat(),
        "updated_at": cart.updated_at.isoformat(),
    }


def _public_base_url(request: Request) -> str:
    origin = request.headers.get("origin", "").strip()
    if origin.startswith(("http://", "https://")):
        return origin.rstrip("/")

    referer = request.headers.get("referer", "").strip()
    parsed_referer = urlparse(referer)
    if parsed_referer.scheme in {"http", "https"} and parsed_referer.netloc:
        return f"{parsed_referer.scheme}://{parsed_referer.netloc}"

    return str(request.base_url).rstrip("/")


def _share_message(store: Store, cart_snapshot: dict[str, Any], checkout_url: str) -> str:
    lines = [f"Olá! Quero finalizar este carrinho da {store.name}:"]
    for item in cart_snapshot["items"][:8]:
        lines.append(
            f"- {item['quantity']}x {item['product_name']} — {_format_brl(item['total_price'])}"
        )
    if len(cart_snapshot["items"]) > 8:
        lines.append(f"- +{len(cart_snapshot['items']) - 8} itens")
    lines.extend([f"Total: {_format_brl(cart_snapshot['total'])}", f"Link seguro: {checkout_url}"])
    return "\n".join(lines)


def _wa_me_url(number: str, message: str) -> str:
    digits = _whatsapp_digits(number)
    if not digits:
        raise HTTPException(status_code=400, detail="WhatsApp da loja não configurado")
    return f"https://wa.me/{digits}?text={quote(message)}"


def _shared_cart_payload(
    *,
    store: Store,
    share_token: CartShareToken,
    cart_snapshot: dict[str, Any],
    request: Request,
) -> dict[str, Any]:
    base_url = _public_base_url(request)
    share_url = f"{base_url}/carrinho/compartilhado/{share_token.token}"
    checkout_url = f"{base_url}/checkout/{share_token.cart_id}?source=whatsapp"
    enabled, number = _whatsapp_config(store)
    if not enabled:
        raise HTTPException(status_code=400, detail="WhatsApp da loja não configurado")
    message = _share_message(store, cart_snapshot, checkout_url)
    return {
        "token": share_token.token,
        "source": share_token.source,
        "expires_at": share_token.expires_at.isoformat(),
        "cart": cart_snapshot,
        "share_url": share_url,
        "checkout_url": checkout_url,
        "message": message,
        "whatsapp_url": _wa_me_url(number, message),
    }


async def _load_cart(cart_id: str, store: Store, db: AsyncSession) -> tuple[Cart, list[CartItem]]:
    result = await db.execute(
        select(Cart).where(Cart.id == _safe_uuid(cart_id), Cart.store_id == store.id)
    )
    cart = result.scalar_one_or_none()
    if cart is None:
        raise HTTPException(status_code=404, detail="Cart not found")

    item_result = await db.execute(
        select(CartItem).where(CartItem.cart_id == cart.id).order_by(CartItem.created_at)
    )
    items = list(item_result.scalars().all())
    return cart, items


async def _create_unique_token(db: AsyncSession) -> str:
    for _attempt in range(5):
        token = secrets.token_urlsafe(18)
        result = await db.execute(select(CartShareToken.id).where(CartShareToken.token == token))
        if result.scalar_one_or_none() is None:
            return token
    raise HTTPException(status_code=503, detail="Não foi possível gerar link do carrinho")


def _parse_snapshot(raw_snapshot: str) -> dict[str, Any]:
    try:
        snapshot = json.loads(raw_snapshot) if raw_snapshot else {}
    except json.JSONDecodeError:
        snapshot = {}
    if not isinstance(snapshot, dict) or "items" not in snapshot:
        raise HTTPException(status_code=404, detail="Shared cart not found")
    return snapshot


def _ensure_not_expired(token: CartShareToken) -> None:
    expires_at = token.expires_at
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=UTC)
    if expires_at <= _now():
        raise HTTPException(status_code=410, detail="Link de carrinho expirado")


@router.post("/carts/{cart_id}/share")
async def share_cart(
    cart_id: str,
    request: Request,
    body: ShareCartRequest | None = None,
    store: Store = Depends(require_public_store),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    enabled, number = _whatsapp_config(store)
    if not enabled or not _whatsapp_digits(number):
        raise HTTPException(status_code=400, detail="WhatsApp da loja não configurado")

    cart, items = await _load_cart(cart_id, store, db)
    if not items:
        raise HTTPException(status_code=400, detail="Carrinho vazio não pode ser compartilhado")

    snapshot = _cart_to_snapshot(cart, items)
    token = await _create_unique_token(db)
    source = (body.source if body else "whatsapp") or "whatsapp"
    share_token = CartShareToken(
        token=token,
        cart_id=cart.id,
        store_id=store.id,
        source=source,
        snapshot=json.dumps(snapshot, ensure_ascii=False),
        expires_at=_now() + SHARED_CART_TTL,
    )
    db.add(share_token)
    await emit_commerce_event(
        db,
        event="cart.shared_whatsapp",
        store_id=store.id,
        tenant_id=store.tenant_id,
        aggregate_type="cart",
        aggregate_id=cart.id,
        payload={"token": token, "source": source},
    )
    await db.commit()
    await db.refresh(share_token)

    return {
        "data": _shared_cart_payload(
            store=store,
            share_token=share_token,
            cart_snapshot=snapshot,
            request=request,
        )
    }


@router.get("/shared-carts/{token}")
async def get_shared_cart(
    token: str,
    request: Request,
    store: Store = Depends(require_public_store),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    result = await db.execute(
        select(CartShareToken).where(
            CartShareToken.token == token,
            CartShareToken.store_id == store.id,
        )
    )
    share_token = result.scalar_one_or_none()
    if share_token is None:
        raise HTTPException(status_code=404, detail="Shared cart not found")

    _ensure_not_expired(share_token)
    snapshot = _parse_snapshot(share_token.snapshot)
    share_token.used_at = _now()
    await db.commit()

    return {
        "data": _shared_cart_payload(
            store=store,
            share_token=share_token,
            cart_snapshot=snapshot,
            request=request,
        )
    }
