"""Money-path go-live gate (Sprint 01 §3): each payment rail reaches ``paid``.

For PIX, card and boleto the flow is:
  checkout/complete -> order ``pending_payment`` + stock reserved
  -> provider webhook (approved) -> order ``paid`` + reservation consumed.

The store runs in simulation mode, so the deterministic ``FakePaymentProvider``
stands in for Stripe / Mercado Pago. Approval is driven by an explicit
``status`` in the webhook payload, mirroring the real providers' shape.
"""

from __future__ import annotations

from decimal import Decimal
from uuid import uuid4

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from apps.api.src.domain.notifications import NotificationEvent
from apps.api.src.infrastructure.db.models import (
    Cart,
    CartItem,
    InventoryLevel,
    Order,
    OrderPayment,
    OutboxEvent,
    Product,
    ProductVariant,
    StockLocation,
    StockReservation,
    Store,
    Tenant,
)
from apps.api.src.main import app

INITIAL_STOCK = 10
ORDER_QTY = 2


async def _seed_checkout(db_session: AsyncSession) -> tuple[Store, ProductVariant, Cart]:
    """Seed a store with one stocked variant and a one-item cart."""
    tenant = Tenant(id=uuid4(), name="Rail Tenant", slug=f"rail-{uuid4().hex[:8]}")
    db_session.add(tenant)
    await db_session.flush()

    store = Store(
        id=uuid4(),
        tenant_id=tenant.id,
        name="Rail Store",
        slug=f"rail-store-{uuid4().hex[:8]}",
        is_active=True,
    )
    db_session.add(store)
    await db_session.flush()

    product = Product(
        id=uuid4(),
        store_id=store.id,
        name="Produto trilho",
        slug=f"produto-trilho-{uuid4().hex[:8]}",
        status="published",
    )
    db_session.add(product)
    await db_session.flush()

    variant = ProductVariant(
        id=uuid4(),
        product_id=product.id,
        store_id=store.id,
        sku=f"RAIL-{uuid4().hex[:8]}",
        name="Default",
        price=Decimal("100.00"),
        is_active=True,
    )
    db_session.add(variant)
    await db_session.flush()

    location = StockLocation(
        id=uuid4(),
        store_id=store.id,
        name="Principal",
        code=f"LOC-{uuid4().hex[:8]}",
        is_active=True,
    )
    db_session.add(location)
    await db_session.flush()

    db_session.add(
        InventoryLevel(
            id=uuid4(),
            variant_id=variant.id,
            location_id=location.id,
            quantity=INITIAL_STOCK,
            reserved_quantity=0,
        )
    )

    cart = Cart(
        id=uuid4(),
        store_id=store.id,
        session_id=f"session-{uuid4().hex[:8]}",
        subtotal=Decimal("100.00"),
        total=Decimal("100.00"),
    )
    db_session.add(cart)
    await db_session.flush()

    db_session.add(
        CartItem(
            id=uuid4(),
            cart_id=cart.id,
            variant_id=variant.id,
            product_id=product.id,
            product_name=product.name,
            variant_name=variant.name,
            sku=variant.sku,
            quantity=ORDER_QTY,
            unit_price=Decimal("50.00"),
            total_price=Decimal("100.00"),
            image_url="",
        )
    )
    await db_session.commit()
    return store, variant, cart


@pytest.mark.asyncio
@pytest.mark.parametrize("method", ["pix", "card", "boleto"])
async def test_payment_rail_reaches_paid_via_webhook(
    db_session: AsyncSession, method: str
) -> None:
    store, variant, cart = await _seed_checkout(db_session)

    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="https://storefront.test",
        headers={"X-Store-Slug": store.slug, "X-Requested-With": "XMLHttpRequest"},
    ) as client:
        # 1. Complete checkout -> order pending_payment, stock reserved.
        complete = await client.post(
            f"/api/v1/checkout/{cart.id}/complete",
            json={"method": method},
        )
        assert complete.status_code == 200, complete.text
        order_id = complete.json()["data"]["order_id"]

        # The order starts unpaid with the cart quantity reserved. Column reads
        # bypass the identity map so we observe what the app's session committed.
        status = (
            await db_session.execute(select(Order.status).where(Order.id == order_id))
        ).scalar_one()
        assert status == "pending_payment"

        provider, pay_status, external_id = (
            await db_session.execute(
                select(
                    OrderPayment.provider,
                    OrderPayment.status,
                    OrderPayment.external_id,
                ).where(OrderPayment.order_id == order_id)
            )
        ).one()
        assert provider == "fake"
        assert pay_status == "pending"
        assert external_id

        reserved = (
            await db_session.execute(
                select(InventoryLevel.reserved_quantity).where(
                    InventoryLevel.variant_id == variant.id
                )
            )
        ).scalar_one()
        assert reserved == ORDER_QTY

        # 2. Provider webhook approves the payment.
        webhook = await client.post(
            f"/api/v1/webhooks/payment/fake/{store.id}",
            json={"id": external_id, "status": "approved"},
        )
        assert webhook.status_code == 200, webhook.text
        assert webhook.json()["payment_status"] == "approved"

    # 3. Order is paid and the reservation has been consumed (no stock leak).
    status = (
        await db_session.execute(select(Order.status).where(Order.id == order_id))
    ).scalar_one()
    assert status == "paid"

    pay_status, paid_at = (
        await db_session.execute(
            select(OrderPayment.status, OrderPayment.paid_at).where(
                OrderPayment.order_id == order_id
            )
        )
    ).one()
    assert pay_status == "approved"
    assert paid_at is not None

    reservation_count = (
        await db_session.execute(
            select(func.count())
            .select_from(StockReservation)
            .where(StockReservation.order_id == order_id)
        )
    ).scalar_one()
    assert reservation_count == 0

    reserved, quantity = (
        await db_session.execute(
            select(InventoryLevel.reserved_quantity, InventoryLevel.quantity).where(
                InventoryLevel.variant_id == variant.id
            )
        )
    ).one()
    assert reserved == 0
    assert quantity == INITIAL_STOCK - ORDER_QTY

    # 4. An order-created notification was queued for dispatch.
    outbox_count = (
        await db_session.execute(
            select(func.count())
            .select_from(OutboxEvent)
            .where(
                OutboxEvent.aggregate_id == str(order_id),
                OutboxEvent.event_type == NotificationEvent.ORDER_CREATED.value,
            )
        )
    ).scalar_one()
    assert outbox_count == 1

    # 5. Payment confirmation (order_paid) was queued once approval landed.
    paid_event_count = (
        await db_session.execute(
            select(func.count())
            .select_from(OutboxEvent)
            .where(
                OutboxEvent.aggregate_id == str(order_id),
                OutboxEvent.event_type == NotificationEvent.ORDER_PAID.value,
            )
        )
    ).scalar_one()
    assert paid_event_count == 1


@pytest.mark.asyncio
async def test_payment_webhook_rejected_marks_failed(db_session: AsyncSession) -> None:
    """A rejected webhook moves the order to ``payment_failed`` (no false paid)."""
    store, _variant, cart = await _seed_checkout(db_session)

    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="https://storefront.test",
        headers={"X-Store-Slug": store.slug, "X-Requested-With": "XMLHttpRequest"},
    ) as client:
        complete = await client.post(
            f"/api/v1/checkout/{cart.id}/complete", json={"method": "pix"}
        )
        assert complete.status_code == 200, complete.text
        order_id = complete.json()["data"]["order_id"]

        external_id = (
            await db_session.execute(
                select(OrderPayment.external_id).where(OrderPayment.order_id == order_id)
            )
        ).scalar_one()

        webhook = await client.post(
            f"/api/v1/webhooks/payment/fake/{store.id}",
            json={"id": external_id, "status": "rejected"},
        )
        assert webhook.status_code == 200, webhook.text

    status = (
        await db_session.execute(select(Order.status).where(Order.id == order_id))
    ).scalar_one()
    assert status == "payment_failed"
