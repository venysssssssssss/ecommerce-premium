"""Stripe Checkout payment provider.

Supports two modes:
- Customer payments: Stripe Checkout Session → redirect URL
- SaaS billing: Stripe Checkout Session for subscription plans

Webhook verification via stripe-signature header.
API: https://docs.stripe.com/api
"""

from __future__ import annotations

import hashlib
import hmac
import time
from decimal import Decimal
from typing import Any

import httpx

from apps.api.src.core.config import settings
from apps.api.src.infrastructure.payments.base import PaymentProvider, PaymentResult


def _verify_stripe_signature(payload: str, signature: str, secret: str) -> bool:
    """Verify Stripe webhook signature.

    Stripe signature format: t=<timestamp>,v1=<signature>
    Signed string: <timestamp>.<payload>
    Algorithm: HMAC-SHA256
    """
    if not signature or not secret:
        return False

    try:
        parts = {}
        for part in signature.split(","):
            key, value = part.strip().split("=", 1)
            parts[key] = value
        ts = int(parts["t"])
        sig = parts.get("v1", "")
    except (ValueError, KeyError):
        return False

    # Reject events older than 5 minutes
    now = int(time.time())
    if abs(now - ts) > 300:
        return False

    signed_payload = f"{ts}.{payload}"
    expected = hmac.new(secret.encode(), signed_payload.encode(), hashlib.sha256).hexdigest()

    return hmac.compare_digest(expected, sig)


def _stripe_headers_fallback() -> dict[str, str]:
    return {
        "Authorization": f"Bearer {settings.stripe_secret_key}",
        "Content-Type": "application/x-www-form-urlencoded",
    }


class StripeCheckoutProvider(PaymentProvider):
    """Stripe payment provider using Checkout Sessions.

    For customer payments, creates a Checkout Session and returns
    the redirect URL. Also usable for SaaS subscription billing.
    """

    provider_name = "stripe"

    def __init__(self, store: Any | None = None) -> None:
        self._base_url: str = "https://api.stripe.com/v1"

        api_key = ""
        if store and store.settings:
            import json

            from apps.api.src.core.security import decrypt_value
            try:
                s_data = json.loads(store.settings)
                api_key_enc = s_data.get("card_gateway_api_key", "")
                if api_key_enc:
                    api_key = decrypt_value(api_key_enc)
            except Exception:
                pass

        if not api_key:
            api_key = settings.stripe_secret_key

        if not api_key:
            raise RuntimeError("STRIPE_SECRET_KEY is not configured")

        self._api_key = api_key

    def _stripe_headers(self) -> dict[str, str]:
        return {
            "Authorization": f"Bearer {self._api_key}",
            "Content-Type": "application/x-www-form-urlencoded",
        }

    @property
    def base_url(self) -> str:
        return self._base_url

    async def create_payment(
        self,
        order_id: str,
        amount: Decimal,
        method: str = "card",
        customer: dict[str, Any] | None = None,
    ) -> PaymentResult:
        """Create a Stripe Checkout Session for one-time payment.

        Args:
            order_id: External reference for the order.
            amount: Amount in BRL (converted to centavos for Stripe).
            method: Payment method hint (card, pix). Stripe BR supports PIX.
            customer: Dict with 'email', 'name', and optional 'stripe_customer_id'.
        """
        customer = customer or {}

        # Stripe uses smallest currency unit (centavos for BRL)
        amount_cents = int(amount * 100)

        body_data: dict[str, Any] = {
            "payment_method_types[]": ["card"],
            "line_items[0][price_data][currency]": "brl",
            "line_items[0][price_data][product_data][name]": f"Pedido {order_id[:8]}",
            "line_items[0][price_data][unit_amount]": str(amount_cents),
            "line_items[0][quantity]": "1",
            "mode": "payment",
            "success_url": (
                settings.admin_app_url.rstrip("/") + "/order-success?session={CHECKOUT_SESSION_ID}"
            ),
            "cancel_url": (settings.admin_app_url.rstrip("/") + "/checkout?cancelled=true"),
            "client_reference_id": order_id,
        }

        if customer.get("email"):
            body_data["customer_email"] = customer["email"]

        url = f"{self.base_url}/checkout/sessions"
        try:
            async with httpx.AsyncClient(timeout=30) as client:
                resp = await client.post(url, data=body_data, headers=self._stripe_headers())
                resp.raise_for_status()
                data = resp.json()
        except httpx.HTTPStatusError as exc:
            error_detail = "Unknown error"
            try:
                error_detail = exc.response.json().get("error", {}).get("message", error_detail)
            except Exception:
                error_detail = exc.response.text
            return PaymentResult(
                success=False, provider_id="", error=f"Stripe error: {error_detail}"
            )
        except httpx.RequestError as exc:
            return PaymentResult(
                success=False, provider_id="", error=f"Stripe network error: {exc}"
            )

        session_id = data["id"]
        checkout_url = data["url"]
        # Stripe doesn't produce PIX codes — store URL as redirect target
        return PaymentResult(
            success=True,
            provider_id=session_id,
            pix_code="",
            pix_qr_url=checkout_url,
        )

    async def check_status(self, provider_id: str) -> str:
        """Check Checkout Session or PaymentIntent status."""
        url = f"{self.base_url}/checkout/sessions/{provider_id}"
        try:
            async with httpx.AsyncClient(timeout=30) as client:
                resp = await client.get(url, headers=self._stripe_headers())
                resp.raise_for_status()
                data = resp.json()
        except (httpx.HTTPStatusError, httpx.RequestError):
            return "unknown"

        # Session status: complete, open, expired
        session_status: str = data.get("status", "unknown")

        if session_status == "complete":
            payment_status = data.get("payment_status", "")
            if payment_status == "paid":
                return "approved"
            if payment_status == "unpaid":
                return "pending"
            return "approved"

        status_map = {
            "open": "pending",
            "expired": "cancelled",
        }
        return status_map.get(session_status, session_status)

    async def handle_webhook(self, payload: dict[str, Any]) -> PaymentResult:
        """Process Stripe webhook events.

        Handles: checkout.session.completed, checkout.session.expired,
                 payment_intent.succeeded, payment_intent.payment_failed
        """
        event_type = payload.get("type", "")
        event_data = payload.get("data", {}).get("object", {})

        if event_type == "checkout.session.completed":
            session_id = event_data.get("id", "")
            payment_intent = event_data.get("payment_intent", "")
            return PaymentResult(
                success=True,
                provider_id=session_id or payment_intent or "",
                status="approved",
            )

        if event_type == "checkout.session.expired":
            return PaymentResult(
                success=True,
                provider_id=event_data.get("id", ""),
                status="cancelled",
                error="Session expired",
            )

        if event_type == "payment_intent.succeeded":
            return PaymentResult(
                success=True,
                provider_id=event_data.get("id", ""),
                status="approved",
            )

        if event_type == "payment_intent.payment_failed":
            return PaymentResult(
                success=False,
                provider_id=event_data.get("id", ""),
                status="failed",
                error=event_data.get("last_payment_error", {}).get("message", "Payment failed"),
            )

        # Unhandled event types are acknowledged but ignored
        return PaymentResult(success=True, provider_id="")

    async def refund_payment(self, provider_id: str, amount: Decimal) -> bool:
        if not self._api_key:
            return True

        target_id = provider_id
        if provider_id.startswith("cs_"):
            url = f"https://api.stripe.com/v1/checkout/sessions/{provider_id}"
            headers = {"Authorization": f"Bearer {self._api_key}"}
            async with httpx.AsyncClient(timeout=5.0) as client:
                resp = await client.get(url, headers=headers)
                if resp.is_success:
                    target_id = resp.json().get("payment_intent") or provider_id

        if not target_id:
            return False

        url = "https://api.stripe.com/v1/refunds"
        headers = {
            "Authorization": f"Bearer {self._api_key}",
            "Content-Type": "application/x-www-form-urlencoded"
        }
        payload = {
            "charge" if target_id.startswith("ch_") else "payment_intent": target_id,
            "amount": int(amount * 100)
        }
        async with httpx.AsyncClient(timeout=5.0) as client:
            resp = await client.post(url, data=payload, headers=headers)
        return resp.is_success



def verify_stripe_webhook(
    payload: str, signature: str, *, secret: str | None = None
) -> bool:
    """Verify Stripe webhook signature.

    Signature header: t=<timestamp>,v1=<signature>
    Uses STRIPE_WEBHOOK_SECRET for verification.
    """
    secret = settings.stripe_webhook_secret if secret is None else secret
    if not secret:
        return False

    return _verify_stripe_signature(payload, signature, secret)
