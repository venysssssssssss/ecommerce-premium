from __future__ import annotations

from decimal import Decimal
from typing import Any
from uuid import uuid4

from apps.api.src.infrastructure.payments.base import PaymentProvider, PaymentResult


class FakePaymentProvider(PaymentProvider):
    provider_name = "fake"

    async def create_payment(
        self,
        order_id: str,
        amount: Decimal,
        method: str,
        customer: dict[str, Any],
    ) -> PaymentResult:
        if method in ("card", "credit_card", "stripe"):
            payment_id = f"fake_card_{uuid4().hex[:16]}"
            return PaymentResult(
                success=True,
                provider_id=payment_id,
                pix_qr_url=f"/checkout/simulado?payment_id={payment_id}&order_id={order_id}",
            )

        if method == "boleto":
            payment_id = f"fake_boleto_{uuid4().hex[:16]}"
            return PaymentResult(
                success=True,
                provider_id=payment_id,
                boleto_url=f"https://boleto.example.com/{payment_id}",
            )

        pix_id = f"fake_pix_{uuid4().hex[:16]}"
        return PaymentResult(
            success=True,
            provider_id=pix_id,
            pix_code=pix_id,
            pix_qr_url=f"https://fake-qr.example.com/{pix_id}",
        )

    async def check_status(self, provider_id: str) -> str:
        return "pending"

    async def handle_webhook(self, payload: dict[str, Any]) -> PaymentResult:
        """Deterministic stub webhook.

        Honors an explicit ``status`` (or ``action``) in the payload so tests and
        local sandbox flows can drive an order to ``paid`` (or ``failed``) without
        a real provider. ``provider_id`` is read from ``id`` or ``data.id`` so the
        payload shape mirrors the real Mercado Pago / Stripe handlers.
        """
        raw_data = payload.get("data")
        data = raw_data if isinstance(raw_data, dict) else {}
        provider_id = str(payload.get("id") or data.get("id") or "")
        status = str(payload.get("status") or payload.get("action") or "pending").lower()
        if status in ("approved", "paid", "succeeded", "success"):
            normalized = "approved"
        elif status in ("rejected", "cancelled", "canceled", "refunded", "failed"):
            normalized = "failed"
        else:
            normalized = "pending"
        return PaymentResult(success=True, provider_id=provider_id, status=normalized)

    async def refund_payment(self, provider_id: str, amount: Decimal) -> bool:
        return True
