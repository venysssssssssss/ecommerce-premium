"""Tests for PaymentProvider abstraction."""

from __future__ import annotations

from decimal import Decimal

import pytest

from apps.api.src.infrastructure.payments.base import PaymentProvider, PaymentResult
from apps.api.src.infrastructure.payments.fake import FakePaymentProvider


def test_payment_result_defaults() -> None:
    """PaymentResult dataclass has sensible defaults."""
    result = PaymentResult(success=True, provider_id="abc")
    assert result.success is True
    assert result.provider_id == "abc"
    assert result.pix_code is None
    assert result.pix_qr_url is None
    assert result.boleto_url is None
    assert result.error is None


def test_payment_result_with_error() -> None:
    """PaymentResult can carry an error message."""
    result = PaymentResult(success=False, provider_id="", error="timeout")
    assert result.success is False
    assert result.error == "timeout"


@pytest.mark.asyncio
async def test_fake_provider_create_payment() -> None:
    """FakePaymentProvider creates a payment with fake pix code."""
    provider = FakePaymentProvider()
    result = await provider.create_payment(
        order_id="order-123",
        amount=Decimal("199.90"),
        method="pix",
        customer={"name": "Thiago", "email": "thiago@test.com"},
    )
    assert result.success is True
    assert result.provider_id.startswith("fake_pix_")
    assert result.pix_code == result.provider_id
    assert result.pix_qr_url is not None
    assert "fake-qr" in result.pix_qr_url


@pytest.mark.asyncio
async def test_fake_provider_check_status() -> None:
    """FakePaymentProvider always returns pending."""
    provider = FakePaymentProvider()
    status = await provider.check_status("fake_pix_abc123")
    assert status == "pending"


@pytest.mark.asyncio
async def test_fake_provider_handle_webhook() -> None:
    """FakePaymentProvider handles webhook payload."""
    provider = FakePaymentProvider()
    result = await provider.handle_webhook(
        {
            "id": "webhook_id_xyz",
            "status": "paid",
        }
    )
    assert result.success is True
    assert result.provider_id == "webhook_id_xyz"


def test_payment_provider_is_abstract() -> None:
    """PaymentProvider is an ABC that cannot be instantiated."""
    with pytest.raises(TypeError):
        PaymentProvider()  # type: ignore[abstract]
