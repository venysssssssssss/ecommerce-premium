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
        provider_id = payload.get("id", "")
        return PaymentResult(success=True, provider_id=provider_id)

    async def refund_payment(self, provider_id: str, amount: Decimal) -> bool:
        return True
