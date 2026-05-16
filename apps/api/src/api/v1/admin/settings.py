"""Store settings API — read/update store configuration."""

from __future__ import annotations

import json
from typing import Any

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from apps.api.src.api.v1.dependencies.auth import require_auth, require_permission, require_store
from apps.api.src.core.database import get_db
from apps.api.src.infrastructure.db.models import Store

router = APIRouter(
    dependencies=[Depends(require_auth), Depends(require_permission("manage_settings"))]
)


class SettingsUpdate(BaseModel):
    name: str | None = None
    currency: str | None = None
    timezone: str | None = None
    email_notifications: bool | None = None
    whatsapp_notifications: bool | None = None
    sms_notifications: bool | None = None
    telegram_notifications: bool | None = None
    email_webhook_url: str | None = None
    whatsapp_webhook_url: str | None = None
    sms_webhook_url: str | None = None


@router.get("")
async def get_settings(
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    try:
        settings = json.loads(store.settings) if store.settings else {}
    except json.JSONDecodeError:
        settings = {}

    return {
        "data": {
            "id": str(store.id),
            "name": store.name,
            "slug": store.slug,
            "domain": store.domain,
            "currency": store.currency,
            "timezone": store.timezone,
            "is_active": store.is_active,
            "settings": settings,
        }
    }


@router.patch("")
async def update_settings(
    body: SettingsUpdate,
    store: Store = Depends(require_store),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    try:
        current_settings = json.loads(store.settings) if store.settings else {}
    except json.JSONDecodeError:
        current_settings = {}

    if body.name is not None:
        store.name = body.name
    if body.currency is not None:
        store.currency = body.currency
    if body.timezone is not None:
        store.timezone = body.timezone

    # Merge notification settings
    if body.email_notifications is not None:
        current_settings["email_notifications"] = body.email_notifications
    if body.whatsapp_notifications is not None:
        current_settings["whatsapp_notifications"] = body.whatsapp_notifications
    if body.sms_notifications is not None:
        current_settings["sms_notifications"] = body.sms_notifications
    if body.telegram_notifications is not None:
        current_settings["telegram_notifications"] = body.telegram_notifications
    if body.email_webhook_url is not None:
        current_settings["email_webhook_url"] = body.email_webhook_url
    if body.whatsapp_webhook_url is not None:
        current_settings["whatsapp_webhook_url"] = body.whatsapp_webhook_url
    if body.sms_webhook_url is not None:
        current_settings["sms_webhook_url"] = body.sms_webhook_url

    store.settings = json.dumps(current_settings)
    await db.commit()

    return {
        "data": {
            "id": str(store.id),
            "name": store.name,
            "slug": store.slug,
            "domain": store.domain,
            "currency": store.currency,
            "timezone": store.timezone,
            "is_active": store.is_active,
            "settings": current_settings,
        }
    }
