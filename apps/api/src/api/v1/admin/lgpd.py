from __future__ import annotations

from typing import Any
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from apps.api.src.api.v1.dependencies.auth import require_permission, require_store
from apps.api.src.core.database import get_db
from apps.api.src.core.security import anonymize_personal_data, build_user_data_export
from apps.api.src.infrastructure.db.models import Order, Store, User

router = APIRouter(dependencies=[Depends(require_permission("manage_settings"))])


class AnonymizeRequest(BaseModel):
    user_email: str


@router.get("/export")
async def export_user_data(
    user_email: str = Query(..., description="Email of the user to export"),
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    """LGPD Art. 18 — Right of access: export all user data by email."""
    user = (await db.execute(select(User).where(User.email == user_email))).scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="Usuário com este e-mail não encontrado.")

    result = await db.execute(
        select(Order).where(Order.customer_email == user_email, Order.store_id == store.id)
    )
    orders = result.scalars().all()

    order_list = [
        {
            "order_number": o.order_number,
            "status": o.status,
            "total": float(o.total),
            "created_at": o.created_at.isoformat(),
            "items_count": len(o.items) if o.items else 0,
        }
        for o in orders
    ]

    export = build_user_data_export(
        user_id=str(user.id),
        orders=order_list,
        consent=[],
    )

    return {"data": export}


@router.post("/anonymize")
async def anonymize_user_data(
    body: AnonymizeRequest,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    """LGPD Art. 18 — Right of deletion: anonymize personal data by email."""
    user = (await db.execute(select(User).where(User.email == body.user_email))).scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="Usuário com este e-mail não encontrado.")

    result = await db.execute(
        select(Order).where(Order.customer_email == body.user_email, Order.store_id == store.id)
    )
    orders = result.scalars().all()

    anonymized_count = 0
    for order in orders:
        before = {
            "customer_name": order.customer_name,
            "customer_email": order.customer_email,
            "customer_phone": order.customer_phone,
        }
        after = anonymize_personal_data(before)
        order.customer_name = after.get("customer_name") or "Anonymized"
        order.customer_email = after.get("customer_email") or "anonymized@deleted"
        order.customer_phone = after.get("customer_phone") or ""
        anonymized_count += 1

    await db.commit()

    return {
        "data": {
            "user_id": str(user.id),
            "orders_anonymized": anonymized_count,
            "message": "Personal data has been anonymized per LGPD Art. 18.",
        }
    }
