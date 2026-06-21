"""Tests for MercadoPagoProvider and StripeCheckoutProvider.

Mocks httpx async client to avoid real API calls.
"""

from __future__ import annotations

from decimal import Decimal
from unittest.mock import AsyncMock, patch

import pytest

from apps.api.src.infrastructure.payments.mercado_pago import MercadoPagoProvider
from apps.api.src.infrastructure.payments.stripe_checkout import StripeCheckoutProvider

PIX_RESPONSE = {
    "id": 7654321,
    "status": "pending",
    "transaction_amount": 199.90,
    "point_of_interaction": {
        "transaction_data": {
            "qr_code": "00020101021226880014br.gov.bcb.pix...",
            "qr_code_base64": "data:image/png;base64,iVBORw0...",
            "ticket_url": "https://www.mercadopago.com.br/payments/7654321/ticket",
        }
    },
}

BOLETO_RESPONSE = {
    "id": 7654322,
    "status": "pending",
    "transaction_amount": 199.90,
    "transaction_details": {
        "external_resource_url": "https://www.mercadopago.com.br/payments/7654322/boleto",
    },
}

STRIPE_SESSION_RESPONSE = {
    "id": "cs_test_abc123",
    "url": "https://checkout.stripe.com/c/pay/cs_test_abc123",
    "status": "open",
    "payment_status": "unpaid",
}


class _FakeResponse:
    """Fake httpx response with sync .json() and .raise_for_status()."""

    def __init__(self, json_data: dict, status_code: int = 200):
        self._json = json_data
        self.status_code = status_code
        self.text = str(json_data)

    def json(self) -> dict:
        return self._json

    def raise_for_status(self) -> None:
        if self.status_code >= 400:
            import httpx

            raise httpx.HTTPStatusError(
                "Error",
                request=object(),
                response=self,  # type: ignore[arg-type]
            )


def _setup_async_client(mock_cls, response):
    """Configure httpx.AsyncClient mock to return `response` from post/get."""
    client = AsyncMock()
    client.post = AsyncMock(return_value=response)
    client.get = AsyncMock(return_value=response)
    mock_cls.return_value.__aenter__.return_value = client
    mock_cls.return_value.__aexit__.return_value = None
    return client


@pytest.fixture
def mp_provider(monkeypatch):
    """MercadoPagoProvider with access token configured."""
    monkeypatch.setattr(
        "apps.api.src.core.config.settings.mercado_pago_access_token",
        "TEST-1234567890-test-access-token",
    )
    return MercadoPagoProvider()


@pytest.fixture
def stripe_provider(monkeypatch):
    """StripeCheckoutProvider with secret key configured."""
    monkeypatch.setattr(
        "apps.api.src.core.config.settings.stripe_secret_key",
        "sk_test_test-secret-key",
    )
    return StripeCheckoutProvider()


# ============================================================
# Mercado Pago
# ============================================================


@pytest.mark.asyncio
async def test_mp_create_pix_payment(mp_provider: MercadoPagoProvider) -> None:
    """Creates PIX payment and extracts QR code data from response."""
    fake_resp = _FakeResponse(PIX_RESPONSE)

    with patch("httpx.AsyncClient") as mock_cls:
        mock_client = _setup_async_client(mock_cls, fake_resp)

        result = await mp_provider.create_payment(
            order_id="order-uuid-123",
            amount=Decimal("199.90"),
            method="pix",
            customer={"name": "Thiago", "email": "thiago@test.com"},
        )

    assert result.success is True
    assert result.provider_id == "7654321"
    assert result.pix_code == "00020101021226880014br.gov.bcb.pix..."
    assert "ticket" in result.pix_qr_url
    assert result.boleto_url == ""

    call_kwargs = mock_client.post.call_args.kwargs
    assert call_kwargs["json"]["payment_method_id"] == "pix"
    assert call_kwargs["json"]["transaction_amount"] == 199.90


@pytest.mark.asyncio
async def test_mp_create_boleto_payment(mp_provider: MercadoPagoProvider) -> None:
    """Creates boleto payment and extracts boleto URL."""
    fake_resp = _FakeResponse(BOLETO_RESPONSE)

    with patch("httpx.AsyncClient") as mock_cls:
        _setup_async_client(mock_cls, fake_resp)

        result = await mp_provider.create_payment(
            order_id="order-uuid-456",
            amount=Decimal("99.90"),
            method="boleto",
            customer={"name": "Ana", "email": "ana@test.com"},
        )

    assert result.success is True
    assert result.provider_id == "7654322"
    assert "boleto" in result.boleto_url


@pytest.mark.asyncio
async def test_mp_create_payment_http_error(mp_provider: MercadoPagoProvider) -> None:
    """Returns failure result on HTTP error from Mercado Pago."""
    fake_resp = _FakeResponse({"message": "Invalid access token"}, status_code=400)

    with patch("httpx.AsyncClient") as mock_cls:
        _setup_async_client(mock_cls, fake_resp)

        result = await mp_provider.create_payment(
            order_id="order-123", amount=Decimal("100"), method="pix"
        )

    assert result.success is False
    assert "Invalid access token" in result.error


@pytest.mark.asyncio
async def test_mp_check_status_approved(mp_provider: MercadoPagoProvider) -> None:
    """Maps Mercado Pago 'approved' to our 'approved' status."""
    fake_resp = _FakeResponse({"id": 7654321, "status": "approved"})

    with patch("httpx.AsyncClient") as mock_cls:
        _setup_async_client(mock_cls, fake_resp)

        status = await mp_provider.check_status("7654321")

    assert status == "approved"


@pytest.mark.asyncio
async def test_mp_check_status_unknown_on_error(mp_provider: MercadoPagoProvider) -> None:
    """Returns 'unknown' when API call fails."""
    fake_resp = _FakeResponse({}, status_code=500)

    with patch("httpx.AsyncClient") as mock_cls:
        _setup_async_client(mock_cls, fake_resp)

        status = await mp_provider.check_status("7654321")

    assert status == "unknown"


# ============================================================
# Stripe
# ============================================================


@pytest.mark.asyncio
async def test_stripe_create_checkout_session(
    stripe_provider: StripeCheckoutProvider,
) -> None:
    """Creates Stripe Checkout Session and returns redirect URL."""
    fake_resp = _FakeResponse(STRIPE_SESSION_RESPONSE)

    with patch("httpx.AsyncClient") as mock_cls:
        mock_client = _setup_async_client(mock_cls, fake_resp)

        result = await stripe_provider.create_payment(
            order_id="order-uuid-123",
            amount=Decimal("199.90"),
            method="card",
            customer={"name": "Thiago", "email": "thiago@test.com"},
        )

    assert result.success is True
    assert result.provider_id == "cs_test_abc123"
    assert "checkout.stripe.com" in result.pix_qr_url
    assert result.pix_code == ""

    call_kwargs = mock_client.post.call_args.kwargs
    assert call_kwargs["data"]["line_items[0][price_data][unit_amount]"] == "19990"
    assert call_kwargs["data"]["mode"] == "payment"


@pytest.mark.asyncio
async def test_stripe_check_status_complete(
    stripe_provider: StripeCheckoutProvider,
) -> None:
    """Returns 'approved' for completed + paid sessions."""
    fake_resp = _FakeResponse(
        {
            "id": "cs_test_abc123",
            "status": "complete",
            "payment_status": "paid",
        }
    )

    with patch("httpx.AsyncClient") as mock_cls:
        _setup_async_client(mock_cls, fake_resp)

        status = await stripe_provider.check_status("cs_test_abc123")

    assert status == "approved"


@pytest.mark.asyncio
async def test_stripe_check_status_expired(
    stripe_provider: StripeCheckoutProvider,
) -> None:
    """Returns 'cancelled' for expired sessions."""
    fake_resp = _FakeResponse({"id": "cs_test_expired", "status": "expired"})

    with patch("httpx.AsyncClient") as mock_cls:
        _setup_async_client(mock_cls, fake_resp)

        status = await stripe_provider.check_status("cs_test_expired")

    assert status == "cancelled"


@pytest.mark.asyncio
async def test_stripe_handle_webhook_completed(
    stripe_provider: StripeCheckoutProvider,
) -> None:
    """Processes checkout.session.completed webhook event."""
    result = await stripe_provider.handle_webhook(
        {
            "type": "checkout.session.completed",
            "data": {
                "object": {
                    "id": "cs_test_abc",
                    "payment_intent": "pi_test_123",
                }
            },
        }
    )

    assert result.success is True
    assert result.provider_id == "cs_test_abc"


@pytest.mark.asyncio
async def test_stripe_webhook_payment_failed(
    stripe_provider: StripeCheckoutProvider,
) -> None:
    """Processes payment_intent.payment_failed webhook event."""
    result = await stripe_provider.handle_webhook(
        {
            "type": "payment_intent.payment_failed",
            "data": {
                "object": {
                    "id": "pi_test_fail",
                    "last_payment_error": {"message": "Card declined"},
                }
            },
        }
    )

    assert result.success is False
    assert "Card declined" in (result.error or "")


# ============================================================
# Signature verification
# ============================================================


def test_verify_mp_signature_valid() -> None:
    """Valid HMAC signature passes verification."""
    import hashlib
    import hmac

    from apps.api.src.infrastructure.payments.mercado_pago import (
        _verify_mp_signature,
    )

    secret = "test-secret"
    payload = '{"action":"payment.updated"}'
    sig = hmac.new(secret.encode(), payload.encode(), hashlib.sha256).hexdigest()

    assert _verify_mp_signature(payload, sig, secret) is True


def test_verify_mp_signature_invalid() -> None:
    """Wrong signature fails verification."""
    from apps.api.src.infrastructure.payments.mercado_pago import (
        _verify_mp_signature,
    )

    assert _verify_mp_signature('{"test":1}', "bad_sig", "secret") is False


def test_verify_mp_webhook_uses_explicit_store_secret() -> None:
    import hashlib
    import hmac

    from apps.api.src.infrastructure.payments.mercado_pago import verify_mp_webhook

    payload = '{"action":"payment.updated"}'
    secret = "store-mp-secret"
    signature = hmac.new(secret.encode(), payload.encode(), hashlib.sha256).hexdigest()

    assert verify_mp_webhook(payload, signature, secret=secret) is True
    assert verify_mp_webhook(payload, signature, secret="") is False


def test_verify_mp_webhook_structured_signature() -> None:
    import hashlib
    import hmac

    from apps.api.src.infrastructure.payments.mercado_pago import verify_mp_webhook

    secret = "store-mp-secret"
    data_id = "PaymentABC"
    request_id = "request-123"
    timestamp = "1712345678"
    manifest = f"id:{data_id.lower()};request-id:{request_id};ts:{timestamp};"
    digest = hmac.new(secret.encode(), manifest.encode(), hashlib.sha256).hexdigest()

    assert verify_mp_webhook(
        "{}",
        f"ts={timestamp},v1={digest}",
        secret=secret,
        request_id=request_id,
        data_id=data_id,
    ) is True


def test_verify_stripe_signature_valid() -> None:
    """Valid Stripe signature passes verification."""
    import hashlib
    import hmac
    import time

    from apps.api.src.infrastructure.payments.stripe_checkout import (
        _verify_stripe_signature,
    )

    secret = "whsec_test"
    ts = int(time.time())
    payload = '{"type":"checkout.session.completed"}'
    signed = f"{ts}.{payload}"
    sig = hmac.new(secret.encode(), signed.encode(), hashlib.sha256).hexdigest()

    assert _verify_stripe_signature(payload, f"t={ts},v1={sig}", secret) is True


def test_verify_stripe_signature_expired() -> None:
    """Stripe signature older than 5 minutes is rejected."""
    import hashlib
    import hmac
    import time

    from apps.api.src.infrastructure.payments.stripe_checkout import (
        _verify_stripe_signature,
    )

    secret = "whsec_test"
    ts = int(time.time()) - 600  # 10 min ago
    payload = '{"type":"test"}'
    signed = f"{ts}.{payload}"
    sig = hmac.new(secret.encode(), signed.encode(), hashlib.sha256).hexdigest()

    assert _verify_stripe_signature(payload, f"t={ts},v1={sig}", secret) is False


def test_verify_stripe_webhook_uses_explicit_store_secret() -> None:
    import hashlib
    import hmac
    import time

    from apps.api.src.infrastructure.payments.stripe_checkout import verify_stripe_webhook

    payload = '{"type":"checkout.session.completed"}'
    secret = "store-whsec"
    timestamp = int(time.time())
    signature = hmac.new(
        secret.encode(), f"{timestamp}.{payload}".encode(), hashlib.sha256
    ).hexdigest()
    header = f"t={timestamp},v1={signature}"

    assert verify_stripe_webhook(payload, header, secret=secret) is True
    assert verify_stripe_webhook(payload, header, secret="") is False
