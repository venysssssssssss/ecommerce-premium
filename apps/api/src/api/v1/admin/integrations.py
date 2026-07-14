"""Webhooks and API keys management."""

from __future__ import annotations

import hashlib
import json
import secrets
from typing import Any
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from apps.api.src.api.v1.dependencies.auth import require_permission, require_store
from apps.api.src.api.v1.dependencies.features import require_feature
from apps.api.src.core.database import get_db
from apps.api.src.core.security import sign_webhook_payload
from apps.api.src.infrastructure.db.models import (
    ApiKey,
    Store,
    WebhookConfig,
    WebhookDelivery,
)

router = APIRouter(
    dependencies=[Depends(require_permission("manage_settings")), Depends(require_feature("api"))]
)


class WebhookCreate(BaseModel):
    url: str
    events: list[str] = []
    is_active: bool = True


class WebhookUpdate(BaseModel):
    url: str | None = None
    events: list[str] | None = None
    is_active: bool | None = None


class ApiKeyCreate(BaseModel):
    name: str


@router.get("/webhooks")
async def list_webhooks(
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    rows = (
        (await db.execute(select(WebhookConfig).where(WebhookConfig.store_id == store.id)))
        .scalars()
        .all()
    )
    return {
        "data": [
            {
                "id": str(w.id),
                "url": w.url,
                "events": json.loads(w.events) if w.events else [],
                "is_active": w.is_active,
                "created_at": w.created_at.isoformat() if w.created_at else "",
            }
            for w in rows
        ]
    }


@router.post("/webhooks")
async def create_webhook(
    body: WebhookCreate,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    secret = secrets.token_hex(16)
    wh = WebhookConfig(
        id=uuid4(),
        store_id=store.id,
        url=body.url,
        events=json.dumps(body.events),
        secret=secret,
        is_active=body.is_active,
    )
    db.add(wh)
    await db.commit()
    return {"data": {"id": str(wh.id), "secret": secret}}


@router.patch("/webhooks/{webhook_id}")
async def update_webhook(
    webhook_id: str,
    body: WebhookUpdate,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    from uuid import UUID

    wh = (
        await db.execute(
            select(WebhookConfig).where(
                WebhookConfig.id == UUID(webhook_id),
                WebhookConfig.store_id == store.id,
            )
        )
    ).scalar_one_or_none()
    if not wh:
        raise HTTPException(status_code=404, detail="Webhook not found")
    if body.url is not None:
        wh.url = body.url
    if body.events is not None:
        wh.events = json.dumps(body.events)
    if body.is_active is not None:
        wh.is_active = body.is_active
    await db.commit()
    return {"data": {"id": str(wh.id), "updated": True}}


@router.delete("/webhooks/{webhook_id}")
async def delete_webhook(
    webhook_id: str,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    from uuid import UUID

    wh = (
        await db.execute(
            select(WebhookConfig).where(
                WebhookConfig.id == UUID(webhook_id),
                WebhookConfig.store_id == store.id,
            )
        )
    ).scalar_one_or_none()
    if not wh:
        raise HTTPException(status_code=404, detail="Webhook not found")
    await db.delete(wh)
    await db.commit()
    return {"data": {"deleted": True}}


@router.post("/webhooks/{webhook_id}/test")
async def test_webhook(
    webhook_id: str,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    from uuid import UUID

    import httpx

    wh = (
        await db.execute(
            select(WebhookConfig).where(
                WebhookConfig.id == UUID(webhook_id),
                WebhookConfig.store_id == store.id,
            )
        )
    ).scalar_one_or_none()
    if not wh:
        raise HTTPException(status_code=404, detail="Webhook not found")

    payload = json.dumps({"event": "test", "store_id": str(store.id)})
    signature = sign_webhook_payload(payload, wh.secret)
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            resp = await client.post(
                wh.url,
                content=payload,
                headers={"X-Fast-Shopping-Signature": signature, "Content-Type": "application/json"},
            )
        return {"data": {"status_code": resp.status_code, "ok": resp.is_success}}
    except Exception as exc:
        return {"data": {"ok": False, "error": str(exc)}}


def _delivery_to_dict(d: WebhookDelivery) -> dict[str, Any]:
    return {
        "id": str(d.id),
        "webhook_id": str(d.webhook_id),
        "event_type": d.event_type,
        "payload": d.payload,
        "status_code": d.status_code,
        "ok": d.ok,
        "attempts": d.attempts,
        "last_error": d.last_error or "",
        "created_at": d.created_at.isoformat() if d.created_at else "",
        "updated_at": d.updated_at.isoformat() if d.updated_at else "",
    }


@router.get("/webhooks/{webhook_id}/deliveries")
async def list_webhook_deliveries(
    webhook_id: str,
    limit: int = 50,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    """Inspector: recent delivery attempts (payload + status) for a webhook."""
    from uuid import UUID

    rows = (
        await db.execute(
            select(WebhookDelivery)
            .where(
                WebhookDelivery.webhook_id == UUID(webhook_id),
                WebhookDelivery.store_id == store.id,
            )
            .order_by(WebhookDelivery.created_at.desc())
            .limit(min(limit, 200))
        )
    ).scalars().all()
    return {"data": [_delivery_to_dict(d) for d in rows]}


@router.post("/webhooks/deliveries/{delivery_id}/retry")
async def retry_webhook_delivery(
    delivery_id: str,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    """Re-send a recorded delivery (retry queue)."""
    from uuid import UUID

    from apps.api.src.infrastructure.webhooks import retry_delivery

    delivery = (
        await db.execute(
            select(WebhookDelivery).where(
                WebhookDelivery.id == UUID(delivery_id),
                WebhookDelivery.store_id == store.id,
            )
        )
    ).scalar_one_or_none()
    if not delivery:
        raise HTTPException(status_code=404, detail="Delivery not found")

    webhook = (
        await db.execute(
            select(WebhookConfig).where(WebhookConfig.id == delivery.webhook_id)
        )
    ).scalar_one_or_none()
    if not webhook:
        raise HTTPException(status_code=404, detail="Webhook not found")

    await retry_delivery(db, delivery, webhook)
    await db.commit()
    return {"data": _delivery_to_dict(delivery)}


@router.post("/search/reindex")
async def reindex_search(
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    """Rebuild the search index for this store's products (on demand)."""
    from apps.api.src.infrastructure.search import reindex_all

    count = await reindex_all(db, store_id=store.id)
    return {"data": {"reindexed": count}}


@router.get("/api-keys")
async def list_api_keys(
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    rows = (await db.execute(select(ApiKey).where(ApiKey.store_id == store.id))).scalars().all()
    return {
        "data": [
            {
                "id": str(k.id),
                "name": k.name,
                "key_prefix": k.key_prefix,
                "is_active": k.is_active,
                "created_at": k.created_at.isoformat() if k.created_at else "",
            }
            for k in rows
        ]
    }


@router.post("/api-keys")
async def create_api_key(
    body: ApiKeyCreate,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    raw_key = f"tc_{secrets.token_urlsafe(32)}"
    key_hash = hashlib.sha256(raw_key.encode()).hexdigest()
    prefix = raw_key[:12]
    ak = ApiKey(
        id=uuid4(),
        store_id=store.id,
        name=body.name,
        key_hash=key_hash,
        key_prefix=prefix,
    )
    db.add(ak)
    await db.commit()
    return {"data": {"id": str(ak.id), "key": raw_key, "key_prefix": prefix}}


@router.delete("/api-keys/{key_id}")
async def delete_api_key(
    key_id: str,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    from uuid import UUID

    ak = (
        await db.execute(
            select(ApiKey).where(ApiKey.id == UUID(key_id), ApiKey.store_id == store.id)
        )
    ).scalar_one_or_none()
    if not ak:
        raise HTTPException(status_code=404, detail="API key not found")
    await db.delete(ak)
    await db.commit()
    return {"data": {"deleted": True}}
