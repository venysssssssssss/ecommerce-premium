from __future__ import annotations

from typing import Any
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import joinedload

from apps.api.src.api.v1.dependencies.auth import require_auth, require_permission, require_store
from apps.api.src.core.database import get_db
from apps.api.src.infrastructure.db.models import (
    InventoryLevel,
    InventoryMovement,
    Product,
    ProductVariant,
    Store,
)

router = APIRouter(dependencies=[Depends(require_auth)])


class InventoryAdjustment(BaseModel):
    variant_id: str
    quantity_change: int
    reason: str


@router.get("", dependencies=[Depends(require_permission("manage_inventory"))])
async def list_inventory(
    page: int = 1,
    per_page: int = 50,
    low_stock_only: bool = False,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    query = (
        select(InventoryLevel)
        .options(joinedload(InventoryLevel.variant).joinedload(ProductVariant.product))
        .join(InventoryLevel.variant)
        .join(ProductVariant.product)
        .where(Product.store_id == store.id)
        .offset((page - 1) * per_page)
        .limit(per_page)
    )
    if low_stock_only:
        query = query.where(
            InventoryLevel.quantity - InventoryLevel.reserved_quantity
            <= InventoryLevel.low_stock_threshold
        )

    # Count
    count_query = (
        select(func.count(InventoryLevel.id))
        .select_from(InventoryLevel)
        .join(InventoryLevel.variant)
        .join(ProductVariant.product)
        .where(Product.store_id == store.id)
    )
    if low_stock_only:
        count_query = count_query.where(
            InventoryLevel.quantity - InventoryLevel.reserved_quantity
            <= InventoryLevel.low_stock_threshold
        )
    total = (await db.execute(count_query)).scalar() or 0

    result = await db.execute(query)
    levels = result.unique().scalars().all()

    return {
        "data": [
            {
                "id": str(lvl.id),
                "variant_id": str(lvl.variant_id),
                "sku": lvl.variant.sku if lvl.variant else "N/A",
                "name": lvl.variant.name if lvl.variant else "N/A",
                "quantity": lvl.quantity,
                "reserved_quantity": lvl.reserved_quantity,
                "available_quantity": lvl.available_quantity,
                "low_stock_threshold": lvl.low_stock_threshold,
                "is_low_stock": lvl.is_low_stock,
            }
            for lvl in levels
        ],
        "meta": {"page": page, "per_page": per_page, "total": total},
    }


@router.post("/adjustments", dependencies=[Depends(require_permission("manage_inventory"))])
async def adjust_inventory(
    body: InventoryAdjustment,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    result = await db.execute(
        select(InventoryLevel)
        .join(InventoryLevel.variant)
        .join(ProductVariant.product)
        .where(
            InventoryLevel.variant_id == UUID(body.variant_id),
            Product.store_id == store.id,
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
