"""Mercado Pago payment provider.

Uses httpx for async HTTP. Supports PIX (default) and boleto payments.
Webhook verification via HMAC-SHA256 of payload + secret.

API docs: https://www.mercadopago.com.br/developers/en/reference
"""

from __future__ import annotations

import hashlib
import hmac
import json
from datetime import UTC, datetime, timedelta
from decimal import Decimal
from typing import Any

import httpx

from apps.api.src.core.config import settings
from apps.api.src.infrastructure.payments.base import PaymentProvider, PaymentResult


def _verify_mp_signature(payload: str, signature: str, secret: str) -> bool:
    """Verify Mercado Pago webhook signature: HMAC-SHA256 of payload."""
    if not signature or not secret:
        return False
    expected = hmac.new(secret.encode(), payload.encode(), hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, signature)


def _get_headers_fallback() -> dict[str, str]:
    token = settings.mercado_pago_access_token
    return {
        "Authorization": f"Bearer {token}",
        "Content-Type": "application/json",
    }


class MercadoPagoProvider(PaymentProvider):
    """Mercado Pago payment provider for Brazilian market.

    Supports PIX (default) and boleto payment methods.
    Uses Mercado Pago's REST API via httpx.
    """

    provider_name = "mercado_pago"

    def __init__(self, store: Any | None = None) -> None:
        self._base_url: str = "https://api.mercadopago.com"

        token = ""
        if store and store.settings:
            import json

            from apps.api.src.core.security import decrypt_value
            try:
                s_data = json.loads(store.settings)
                token_enc = s_data.get("mercado_pago_access_token", "")
                if token_enc:
                    token = decrypt_value(token_enc)
            except Exception:
                pass

        if not token:
            token = settings.mercado_pago_access_token

        if not token:
            raise RuntimeError("MERCADO_PAGO_ACCESS_TOKEN is not configured")

        self._token = token

    def _get_headers(self) -> dict[str, str]:
        return {
            "Authorization": f"Bearer {self._token}",
            "Content-Type": "application/json",
        }

    @property
    def base_url(self) -> str:
        return self._base_url

    async def create_payment(
        self,
        order_id: str,
        amount: Decimal,
        method: str = "pix",
        customer: dict[str, Any] | None = None,
    ) -> PaymentResult:
        """Create a PIX or boleto payment via Mercado Pago.

        Args:
            order_id: External reference for the order.
            amount: Transaction amount in BRL.
            method: Payment method: 'pix' or 'boleto'.
            customer: Dict with 'email' and 'name' keys.
        """
        customer = customer or {}
        payer_email = customer.get("email", "")
        payer_name = customer.get("name", "")

        payment_method_id = "pix" if method == "pix" else "bolbradesco"

        body: dict[str, Any] = {
            "transaction_amount": float(amount),
            "description": f"Pedido {order_id[:8]}",
            "payment_method_id": payment_method_id,
            "payer": {"email": payer_email, "first_name": payer_name},
            "external_reference": order_id,
        }

        # PIX: 30 min expiration from now
        # Boleto: 3 days from now
        if method == "pix":
            expiration = datetime.now(UTC) + timedelta(minutes=30)
        else:
            expiration = datetime.now(UTC) + timedelta(days=3)
        body["date_of_expiration"] = expiration.strftime("%Y-%m-%dT%H:%M:%S.000Z")

        url = f"{self.base_url}/v1/payments"
        try:
            async with httpx.AsyncClient(timeout=30) as client:
                resp = await client.post(url, json=body, headers=self._get_headers())
                resp.raise_for_status()
                data = resp.json()
        except httpx.HTTPStatusError as exc:
            error_detail = "Unknown error"
            try:
                error_detail = exc.response.json().get("message", error_detail)
            except Exception:
                error_detail = exc.response.text
            return PaymentResult(
                success=False, provider_id="", error=f"Mercado Pago error: {error_detail}"
            )
        except httpx.RequestError as exc:
            return PaymentResult(
                success=False, provider_id="", error=f"Mercado Pago network error: {exc}"
            )

        mp_id = str(data["id"])
        pix_code = ""
        pix_qr_url = ""

        # Extract PIX QR code from point_of_interaction
        poi = data.get("point_of_interaction", {})
        tx_data = poi.get("transaction_data", {})
        pix_code = tx_data.get("qr_code", "")
        pix_qr_url = tx_data.get("ticket_url", "") or tx_data.get("qr_code_base64", "")

        boleto_url = ""
        if method == "boleto":
            boleto_url = data.get("transaction_details", {}).get("external_resource_url", "")

        return PaymentResult(
            success=True,
            provider_id=mp_id,
            pix_code=pix_code,
            pix_qr_url=pix_qr_url,
            boleto_url=boleto_url,
        )

    async def check_status(self, provider_id: str) -> str:
        """Check payment status on Mercado Pago.

        Returns one of: pending, approved, rejected, cancelled, refunded, charged_back.
        """
        url = f"{self.base_url}/v1/payments/{provider_id}"
        try:
            async with httpx.AsyncClient(timeout=30) as client:
                resp = await client.get(url, headers=self._get_headers())
                resp.raise_for_status()
                data = resp.json()
        except (httpx.HTTPStatusError, httpx.RequestError):
            return "unknown"

        raw_status: str = data.get("status", "unknown")
        # Map Mercado Pago statuses to our internal statuses
        status_map = {
            "pending": "pending",
            "approved": "approved",
            "authorized": "approved",
            "in_process": "pending",
            "in_mediation": "pending",
            "rejected": "rejected",
            "cancelled": "cancelled",
            "refunded": "refunded",
            "charged_back": "charged_back",
        }
        return status_map.get(raw_status, raw_status)

    async def handle_webhook(self, payload: dict[str, Any]) -> PaymentResult:
        """Process Mercado Pago webhook notification.

        Expected payload: {"action": "payment.updated", "data": {"id": "..."}}

        Webhook signature must be verified separately via X-Signature header.
        """
        action = payload.get("action", "")
        data = payload.get("data", {})
        provider_id = str(data.get("id", ""))

        if action == "test" or not provider_id:
            return PaymentResult(success=True, provider_id=provider_id or "test")

        status = await self.check_status(provider_id)

        if status == "unknown":
            return PaymentResult(
                success=False,
                provider_id=provider_id,
                status="unknown",
                error="Unable to fetch payment status",
            )

        # Map Mercado Pago status to success/failure.
        # Non-terminal states (pending, in_process) are not failures.
        success = status in ("approved", "pending")
        return PaymentResult(
            success=success,
            provider_id=provider_id,
            status=status,
            error=None if success else f"Payment {status}",
        )

    async def refund_payment(self, provider_id: str, amount: Decimal) -> bool:
        if not self._token:
            return True
        url = f"https://api.mercadopago.com/v1/payments/{provider_id}/refunds"
        headers = self._get_headers()
        payload = {"amount": float(amount)}
        async with httpx.AsyncClient(timeout=5.0) as client:
            resp = await client.post(url, json=payload, headers=headers)
        return resp.is_success



def verify_mp_webhook(
    payload: dict[str, Any] | str,
    signature: str,
    *,
    secret: str | None = None,
    request_id: str | None = None,
    data_id: str | None = None,
) -> bool:
    """Verify Mercado Pago webhook signature.

    Signature format: HMAC-SHA256(<secret>, <payload-json>)
    Checks header: X-Signature or x-signature.
    """
    secret = settings.mercado_pago_webhook_secret if secret is None else secret
    if not secret:
        return False

    if request_id and data_id and "ts=" in signature and "v1=" in signature:
        try:
            signature_parts = dict(
                part.strip().split("=", 1) for part in signature.split(",")
            )
            timestamp = signature_parts["ts"]
            received = signature_parts["v1"]
        except (KeyError, ValueError):
            return False
        manifest = f"id:{data_id.lower()};request-id:{request_id};ts:{timestamp};"
        expected = hmac.new(
            secret.encode(), manifest.encode(), hashlib.sha256
        ).hexdigest()
        return hmac.compare_digest(expected, received)

    payload_str = payload if isinstance(payload, str) else json.dumps(payload)
    return _verify_mp_signature(payload_str, signature, secret)
