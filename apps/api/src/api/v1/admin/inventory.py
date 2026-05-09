from __future__ import annotations

from typing import Any
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from apps.api.src.core.database import get_db
from apps.api.src.infrastructure.db.models import (
    InventoryLevel,
    InventoryMovement,
    ProductVariant,
)

router = APIRouter()


class InventoryAdjustment(BaseModel):
    variant_id: str
    quantity_change: int
    reason: str


@router.get("/inventory")
async def list_inventory(
    page: int = 1,
    per_page: int = 50,
    low_stock_only: bool = False,
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    query = select(InventoryLevel)
    if low_stock_only:
        query = query.where(
            InventoryLevel.quantity - InventoryLevel.reserved_quantity
            <= InventoryLevel.low_stock_threshold
        )
    query = query.offset((page - 1) * per_page).limit(per_page)

    result = await db.execute(query)
    levels = result.scalars().all()

    data = []
    for level in levels:
        variant_result = await db.execute(
            select(ProductVariant).where(ProductVariant.id == level.variant_id)
        )
        variant = variant_result.scalar_one_or_none()
        data.append({
            "id": str(level.id),
            "variant_id": str(level.variant_id),
            "sku": variant.sku if variant else "N/A",
            "name": variant.name if variant else "N/A",
            "quantity": level.quantity,
            "reserved_quantity": level.reserved_quantity,
            "available_quantity": level.available_quantity,
            "low_stock_threshold": level.low_stock_threshold,
            "is_low_stock": level.is_low_stock,
        })

    return {"data": data, "meta": {"page": page, "per_page": per_page}}


@router.post("/inventory/adjustments")
async def adjust_inventory(
    body: InventoryAdjustment,
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    result = await db.execute(
        select(InventoryLevel).where(
            InventoryLevel.variant_id == UUID(body.variant_id)
        )
    )
    level = result.scalar_one_or_none()
    if not level:
        raise HTTPException(status_code=404, detail="Inventory level not found")

    old_qty = level.quantity
    level.quantity += body.quantity_change
    if level.quantity < 0:
        level.quantity = 0

    movement = InventoryMovement(
        id=uuid4(),
        variant_id=UUID(body.variant_id),
        location_id=level.location_id,
        type="adjustment",
        quantity_change=body.quantity_change,
        reason=body.reason,
    )
    db.add(movement)
    await db.commit()

    return {
        "data": {
            "variant_id": body.variant_id,
            "old_quantity": old_qty,
            "new_quantity": level.quantity,
            "change": body.quantity_change,
            "reason": body.reason,
        }
    }
