from __future__ import annotations

from datetime import UTC, datetime
from uuid import UUID

from apps.api.src.infrastructure.db.models import (
    InventoryLevel,
    Order,
    StockReservation,
)
from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession


async def _locked_inventory(
    session: AsyncSession, variant_id: UUID
) -> InventoryLevel:
    result = await session.execute(
        select(InventoryLevel)
        .where(InventoryLevel.variant_id == variant_id)
        .with_for_update()
    )
    inventory = result.scalar_one_or_none()
    if inventory is None:
        raise RuntimeError(f"inventory not found for variant {variant_id}")
    return inventory


def _validate_reservation(inventory: InventoryLevel, reservation: StockReservation) -> None:
    if reservation.quantity <= 0:
        raise RuntimeError("reservation quantity must be positive")
    if inventory.reserved_quantity < reservation.quantity:
        raise RuntimeError("reservation exceeds inventory reserved quantity")
    if inventory.quantity < reservation.quantity:
        raise RuntimeError("reservation exceeds inventory quantity")


async def consume_order_reservations(session: AsyncSession, order_id: UUID) -> int:
    result = await session.execute(
        select(StockReservation)
        .where(StockReservation.order_id == order_id)
        .with_for_update()
    )
    reservations = result.scalars().all()
    for reservation in reservations:
        inventory = await _locked_inventory(session, reservation.variant_id)
        _validate_reservation(inventory, reservation)
        inventory.quantity -= reservation.quantity
        inventory.reserved_quantity -= reservation.quantity
        await session.delete(reservation)
    return len(reservations)


async def release_expired_reservations(
    session: AsyncSession, *, now: datetime | None = None
) -> int:
    cutoff = now or datetime.now(UTC)
    result = await session.execute(
        select(StockReservation)
        .outerjoin(Order, Order.id == StockReservation.order_id)
        .where(
            StockReservation.expires_at < cutoff,
            or_(StockReservation.order_id.is_(None), Order.status == "pending_payment"),
        )
        .with_for_update()
    )
    reservations = result.scalars().all()
    for reservation in reservations:
        inventory = await _locked_inventory(session, reservation.variant_id)
        _validate_reservation(inventory, reservation)
        inventory.reserved_quantity -= reservation.quantity
        await session.delete(reservation)
    return len(reservations)
