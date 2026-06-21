"""Admin in-app notifications and email templates."""

from __future__ import annotations

from typing import Any
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from apps.api.src.api.v1.dependencies.auth import require_permission, require_store
from apps.api.src.core.config import settings
from apps.api.src.core.database import get_db
from apps.api.src.infrastructure.db.models import AdminNotification, NotificationTemplate, Store

router = APIRouter(dependencies=[Depends(require_permission("manage_settings"))])


@router.get("/notifications")
async def list_notifications(
    unread_only: bool = False,
    limit: int = Query(20, ge=1, le=50),
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    query = (
        select(AdminNotification)
        .where(AdminNotification.store_id == store.id)
        .order_by(AdminNotification.created_at.desc())
        .limit(limit)
    )
    if unread_only:
        query = query.where(AdminNotification.is_read.is_(False))

    rows = (await db.execute(query)).scalars().all()
    unread = (
        await db.execute(
            select(func.count(AdminNotification.id)).where(
                AdminNotification.store_id == store.id,
                AdminNotification.is_read.is_(False),
            )
        )
    ).scalar() or 0

    return {
        "data": [
            {
                "id": str(n.id),
                "title": n.title,
                "message": n.message,
                "type": n.type,
                "is_read": n.is_read,
                "created_at": n.created_at.isoformat() if n.created_at else "",
            }
            for n in rows
        ],
        "meta": {"unread_count": unread},
    }


@router.patch("/notifications/{notification_id}/read")
async def mark_read(
    notification_id: str,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    n = (
        await db.execute(
            select(AdminNotification).where(
                AdminNotification.id == UUID(notification_id),
                AdminNotification.store_id == store.id,
            )
        )
    ).scalar_one_or_none()
    if not n:
        raise HTTPException(status_code=404, detail="Notification not found")
    n.is_read = True
    await db.commit()
    return {"data": {"id": notification_id, "is_read": True}}


@router.patch("/notifications/read-all")
async def mark_all_read(
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    rows = (
        (
            await db.execute(
                select(AdminNotification).where(
                    AdminNotification.store_id == store.id,
                    AdminNotification.is_read.is_(False),
                )
            )
        )
        .scalars()
        .all()
    )
    for n in rows:
        n.is_read = True
    await db.commit()
    return {"data": {"marked": len(rows)}}


class TemplateUpdate(BaseModel):
    subject: str | None = None
    body: str | None = None
    is_active: bool | None = None


class TestSendRequest(BaseModel):
    event_type: str = "order_created"
    recipient: str
    channel: str = "email"


@router.post("/notifications/test-send")
async def test_send_notification(
    body: TestSendRequest,
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    """Dispatch a real template to a test address through NotificationService."""
    from apps.api.src.domain.notifications import (
        ChannelRouter,
        EmailChannel,
        NotificationChannel,
        NotificationService,
        WhatsAppChannel,
    )

    channel = (
        NotificationChannel.WHATSAPP
        if body.channel.lower() == "whatsapp"
        else NotificationChannel.EMAIL
    )
    router_ = ChannelRouter(
        adapters={
            NotificationChannel.EMAIL: EmailChannel(),
            NotificationChannel.WHATSAPP: WhatsAppChannel(),
        }
    )
    service = NotificationService(router=router_)

    sample_context = {
        "customer_name": "Cliente Teste",
        "order_number": "TESTE-0001",
        "total": "199,90",
        "payment_method": "pix",
        "items_summary": "1x Produto Demonstração",
        "delivery_estimate": "3 dias úteis",
        "tracking_url": f"{settings.storefront_app_url}/minha-conta",
        "tracking_code": "BR123456789",
        "carrier": "Correios",
        "store_name": store.name,
        "whatsapp_opt_in": channel == NotificationChannel.WHATSAPP,
    }
    results = await service.send_notification(
        event_type=body.event_type,
        recipient=body.recipient,
        context=sample_context,
        channels=[channel],
    )
    return {"data": {"sent": bool(results.get(channel)), "channel": channel.value}}


@router.get("/notification-templates")
async def list_templates(
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    rows = (
        (
            await db.execute(
                select(NotificationTemplate).where(NotificationTemplate.store_id == store.id)
            )
        )
        .scalars()
        .all()
    )
    return {
        "data": [
            {
                "id": str(t.id),
                "event_key": t.event_key,
                "channel": t.channel,
                "subject": t.subject,
                "body": t.body,
                "is_active": t.is_active,
            }
            for t in rows
        ]
    }


@router.patch("/notification-templates/{template_id}")
async def update_template(
    template_id: str,
    body: TemplateUpdate,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    t = (
        await db.execute(
            select(NotificationTemplate).where(
                NotificationTemplate.id == UUID(template_id),
                NotificationTemplate.store_id == store.id,
            )
        )
    ).scalar_one_or_none()
    if not t:
        raise HTTPException(status_code=404, detail="Template not found")
    if body.subject is not None:
        t.subject = body.subject
    if body.body is not None:
        t.body = body.body
    if body.is_active is not None:
        t.is_active = body.is_active
    await db.commit()
    return {"data": {"id": str(t.id), "updated": True}}


def seed_default_templates(store_id: UUID) -> list[NotificationTemplate]:
    defaults = [
        (
            "order_confirmed",
            "Pedido confirmado",
            "Olá {{customer_name}}, seu pedido #{{order_number}} foi confirmado.",
        ),
        (
            "order_shipped",
            "Pedido enviado",
            "Seu pedido #{{order_number}} foi enviado. Rastreio: {{tracking_code}}",
        ),
        (
            "low_stock",
            "Estoque baixo",
            "O produto {{product_name}} está com estoque baixo ({{quantity}} unidades).",
        ),
    ]
    return [
        NotificationTemplate(
            id=uuid4(),
            store_id=store_id,
            event_key=key,
            channel="email",
            subject=subj,
            body=body,
        )
        for key, subj, body in defaults
    ]
