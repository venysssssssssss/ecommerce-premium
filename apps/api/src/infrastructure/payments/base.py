from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass
from decimal import Decimal
from typing import Any


@dataclass
class PaymentResult:
    success: bool
    provider_id: str
    status: str = "pending"  # pending | approved | rejected | cancelled | refunded | failed
    pix_code: str | None = None
    pix_qr_url: str | None = None
    boleto_url: str | None = None
    error: str | None = None


class PaymentProvider(ABC):
    provider_name: str

    @abstractmethod
    async def create_payment(
        self,
        order_id: str,
        amount: Decimal,
        method: str,
        customer: dict[str, Any],
    ) -> PaymentResult: ...

    @abstractmethod
    async def check_status(self, provider_id: str) -> str: ...

    @abstractmethod
    async def handle_webhook(self, payload: dict[str, Any]) -> PaymentResult: ...

    @abstractmethod
    async def refund_payment(self, provider_id: str, amount: Decimal) -> bool: ...
