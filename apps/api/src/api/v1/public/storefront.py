from __future__ import annotations

import json
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import joinedload

from apps.api.src.core.database import get_db
from apps.api.src.domain.stores.schemas import parse_store_settings
from apps.api.src.infrastructure.cache.store_config import store_config_cache
from apps.api.src.infrastructure.db.models import Store, Subscription

router = APIRouter()


@router.get("/cep/{cep}")
async def lookup_cep(cep: str) -> dict[str, Any]:
    """Server-side CEP lookup (address pre-fill / freight)."""
    from apps.api.src.infrastructure.shipping import get_cep_lookup, normalize_cep

    try:
        normalize_cep(cep)
    except ValueError:
        raise HTTPException(status_code=422, detail="CEP inválido") from None

    address = await get_cep_lookup().lookup(cep)
    if address is None:
        raise HTTPException(status_code=404, detail="CEP não encontrado")
    return {"data": address.as_dict()}


def _storefront_payload(store: Store, subscription: Subscription | None = None) -> dict[str, Any]:
    try:
        raw_settings = json.loads(store.settings) if store.settings else {}
    except json.JSONDecodeError:
        raw_settings = {}

    settings = parse_store_settings(raw_settings)
    dumped = settings.model_dump(mode="json")
    # Freight truth for the storefront strip: the configured threshold lives at
    # the settings root (used by the cart shipping endpoint), not inside merch.
    dumped["merch"]["free_shipping_min_total"] = raw_settings.get("free_shipping_min_total")
    return {
        "theme": dumped["theme"],
        "merch": dumped["merch"],
        "store": {
            "name": store.name,
            "slug": store.slug,
            "currency": store.currency,
            "timezone": store.timezone,
            "subscription_status": subscription.status if subscription else "none",
            "subscription_ends_at": (
                subscription.ends_at.isoformat() if subscription and subscription.ends_at else None
            ),
        },
    }


def _store_slug_from_request(request: Request, store: str | None) -> str | None:
    if store:
        return store
    host = request.headers.get("host", "").split(":", 1)[0].strip().lower()
    return host or None


@router.get("/storefront/config")
async def get_storefront_config(
    request: Request,
    store: str | None = None,
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    store_slug = _store_slug_from_request(request, store)
    if not store_slug:
        raise HTTPException(status_code=400, detail="store query param or Host header is required")

    cached = await store_config_cache.get(store_slug)
    if cached is not None:
        return cached

    result = await db.execute(
        select(Store).where(
            ((Store.slug == store_slug) | (Store.domain == store_slug)),
            Store.is_active.is_(True),
        )
    )
    resolved_store = result.scalar_one_or_none()
    if resolved_store is None:
        raise HTTPException(status_code=404, detail="Store not found")

    subscription = (
        await db.execute(
            select(Subscription)
            .options(joinedload(Subscription.plan))
            .where(
                Subscription.tenant_id == resolved_store.tenant_id,
                Subscription.status.in_(["active", "trialing", "past_due"]),
            )
            .order_by(Subscription.created_at.desc())
            .limit(1)
        )
    ).scalar_one_or_none()

    payload = _storefront_payload(resolved_store, subscription)
    await store_config_cache.set(resolved_store.slug, payload, ttl=60)
    if store_slug != resolved_store.slug:
        await store_config_cache.set(store_slug, payload, ttl=60)
    return payload
