"""Sprint 04: RMA — create return + transition to refunded triggers refund."""

from __future__ import annotations

from uuid import uuid4

import pytest
from sqlalchemy import select

from apps.api.src.api.v1.admin.orders import (
    ReturnCreate,
    ReturnUpdate,
    create_return,
    update_return,
)
from apps.api.src.infrastructure.db.models import Order, OrderItem, OrderPayment, Store, User


@pytest.mark.asyncio
async def test_rma_create_and_refund(db_session, test_store):
    store = (
        await db_session.execute(select(Store).where(Store.slug == test_store))
    ).scalar_one()

    order = Order(
        id=uuid4(),
        store_id=store.id,
        order_number=f"RMA{uuid4().hex[:6].upper()}",
        customer_name="Cliente",
        customer_email="c@x.com",
        customer_phone="",
        status="paid",
        subtotal=100,
        total=100,
    )
    db_session.add(order)
    item = OrderItem(
        id=uuid4(),
        order_id=order.id,
        product_name="Item",
        sku="SKU1",
        quantity=1,
        unit_price=100,
        total_price=100,
    )
    db_session.add(item)
    db_session.add(
        OrderPayment(
            id=uuid4(),
            order_id=order.id,
            method="pix",
            amount=100,
            status="approved",
            external_id="",  # simulation refund path
        )
    )
    actor = User(
        id=uuid4(),
        name="RMA Admin",
        email=f"rma-{uuid4().hex[:8]}@example.com",
        hashed_password="x",
        role="owner",
    )
    db_session.add(actor)
    await db_session.commit()

    created = await create_return(
        str(order.id),
        ReturnCreate(items=[{"item_id": str(item.id), "quantity": 1}], reason="defeito"),
        db=db_session,
        store=store,
        current_user=actor,
    )
    rma = created["data"]
    assert rma["status"] == "requested"
    assert rma["refund_amount"] == 100.0, rma

    updated = await update_return(
        rma["id"], ReturnUpdate(status="refunded"), db=db_session, store=store
    )
    assert updated["data"]["status"] == "refunded"
    assert updated["data"]["refund_status"] == "completed", updated

    refreshed = (
        await db_session.execute(select(Order).where(Order.id == order.id))
    ).scalar_one()
    assert refreshed.status == "refunded"
