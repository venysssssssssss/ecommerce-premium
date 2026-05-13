from __future__ import annotations

from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from apps.api.src.infrastructure.db.models import InventoryLevel


async def get_stock_for_variants(
    db: AsyncSession,
    variant_ids: list[UUID],
) -> dict[UUID, int]:
    """Return {variant_id: available_quantity} for given variant IDs."""
    if not variant_ids:
        return {}
    result = await db.execute(
        select(
            InventoryLevel.variant_id,
            func.sum(
                InventoryLevel.quantity - InventoryLevel.reserved_quantity
            ).label("available"),
        )
        .where(InventoryLevel.variant_id.in_(variant_ids))
        .group_by(InventoryLevel.variant_id)
    )
    return {row.variant_id: max(0, row.available) for row in result.all()}
