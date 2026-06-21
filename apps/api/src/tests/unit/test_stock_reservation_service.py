from __future__ import annotations

from uuid import uuid4

import pytest

from apps.api.src.infrastructure.db.models import InventoryLevel, StockReservation
from apps.api.src.infrastructure.services.stock_reservations import (
    consume_order_reservations,
    release_expired_reservations,
)


class _ScalarResult:
    def __init__(self, values):
        self.values = values

    def scalars(self):
        return self

    def all(self):
        return list(self.values)

    def scalar_one_or_none(self):
        return self.values[0] if self.values else None


class _Session:
    def __init__(self, results):
        self.results = list(results)
        self.deleted = []

    async def execute(self, statement):
        return self.results.pop(0)

    async def delete(self, value):
        self.deleted.append(value)


def _reservation(order_id, variant_id, quantity=2):
    return StockReservation(
        id=uuid4(),
        order_id=order_id,
        variant_id=variant_id,
        quantity=quantity,
    )


def _inventory(variant_id, quantity=10, reserved=2):
    return InventoryLevel(
        id=uuid4(),
        variant_id=variant_id,
        location_id=uuid4(),
        quantity=quantity,
        reserved_quantity=reserved,
    )


@pytest.mark.asyncio
async def test_consume_order_reservations_converts_reserved_stock_to_sale() -> None:
    order_id = uuid4()
    variant_id = uuid4()
    reservation = _reservation(order_id, variant_id)
    inventory = _inventory(variant_id)
    session = _Session([_ScalarResult([reservation]), _ScalarResult([inventory])])

    consumed = await consume_order_reservations(session, order_id)

    assert consumed == 1
    assert inventory.quantity == 8
    assert inventory.reserved_quantity == 0
    assert session.deleted == [reservation]


@pytest.mark.asyncio
async def test_consume_rejects_inconsistent_reserved_quantity() -> None:
    order_id = uuid4()
    variant_id = uuid4()
    reservation = _reservation(order_id, variant_id, quantity=3)
    inventory = _inventory(variant_id, reserved=2)
    session = _Session([_ScalarResult([reservation]), _ScalarResult([inventory])])

    with pytest.raises(RuntimeError, match="reservation exceeds inventory"):
        await consume_order_reservations(session, order_id)


@pytest.mark.asyncio
async def test_release_expired_reservations_restores_availability() -> None:
    variant_id = uuid4()
    reservation = _reservation(uuid4(), variant_id)
    inventory = _inventory(variant_id)
    session = _Session([_ScalarResult([reservation]), _ScalarResult([inventory])])

    released = await release_expired_reservations(session)

    assert released == 1
    assert inventory.quantity == 10
    assert inventory.reserved_quantity == 0
    assert session.deleted == [reservation]
