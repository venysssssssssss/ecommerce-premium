from __future__ import annotations

from apps.api.src.infrastructure.db.models import OrderPayment, StockReservation


def test_stock_reservation_is_linked_to_order() -> None:
    assert "order_id" in StockReservation.__table__.c
    assert StockReservation.__table__.c.order_id.index is True


def test_order_payment_records_provider() -> None:
    assert "provider" in OrderPayment.__table__.c
    assert OrderPayment.__table__.c.provider.default.arg == "fake"
