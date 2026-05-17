from __future__ import annotations

from typing import Any
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from apps.api.src.api.v1.dependencies.auth import require_permission, require_store
from apps.api.src.core.database import get_db
from apps.api.src.core.security import anonymize_personal_data, build_user_data_export
from apps.api.src.infrastructure.db.models import Order, Store

router = APIRouter(dependencies=[Depends(require_permission("manage_settings"))])


@router.get("/export/{user_id}")
async def export_user_data(
    user_id: str,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    """LGPD Art. 18 — Right of access: export all user data."""
    try:
        uid = UUID(user_id)
    except ValueError:
        raise HTTPException(status_code=422, detail="Invalid user ID format") from None

    result = await db.execute(
        select(Order).where(Order.customer_id == uid, Order.store_id == store.id)
    )
    orders = result.scalars().all()

    if not orders:
        raise HTTPException(status_code=404, detail="No data found for this user")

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
        user_id=user_id,
        orders=order_list,
        consent=[],
    )

    return {"data": export}


@router.delete("/delete/{user_id}")
async def anonymize_user_data(
    user_id: str,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    """LGPD Art. 18 — Right of deletion: anonymize personal data."""
    try:
        uid = UUID(user_id)
    except ValueError:
        raise HTTPException(status_code=422, detail="Invalid user ID format") from None

    result = await db.execute(
        select(Order).where(Order.customer_id == uid, Order.store_id == store.id)
    )
    orders = result.scalars().all()

    if not orders:
        raise HTTPException(status_code=404, detail="No data found for this user")

    anonymized_count = 0
    for order in orders:
        before = {
            "customer_name": order.customer_name,
            "customer_email": order.customer_email,
            "customer_phone": order.customer_phone,
        }
        after = anonymize_personal_data(before)
        order.customer_name = after.get("customer_name", "Anonymized")
        order.customer_email = after.get("customer_email", "anonymized@deleted")
        order.customer_phone = after.get("customer_phone", "")
        anonymized_count += 1

    await db.commit()

    return {
        "data": {
            "user_id": user_id,
            "orders_anonymized": anonymized_count,
            "message": "Personal data has been anonymized per LGPD Art. 18.",
        }
    }
