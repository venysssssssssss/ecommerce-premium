"""Melhor Envio shipping provider (real HTTP behind the ShippingProvider port).

Wraps the Melhor Envio shipment-calculate API. Credentials come from config; the
adapter is provider-agnostic from the caller's perspective, so tests exercise the
interface against the fake provider and this implementation is wired only when a
token is configured. Network/credential failures raise ``ShippingProviderError``
so the factory/endpoint can degrade gracefully.
"""

from __future__ import annotations

from decimal import Decimal

import httpx

from apps.api.src.core.logging import get_logger
from apps.api.src.infrastructure.shipping.models import (
    ShippingOption,
    ShippingPackage,
    normalize_cep,
)

logger = get_logger(__name__)

DEFAULT_BASE_URL = "https://www.melhorenvio.com.br"
SANDBOX_BASE_URL = "https://sandbox.melhorenvio.com.br"


class ShippingProviderError(RuntimeError):
    """Raised when the carrier API call fails."""


class MelhorEnvioProvider:
    """Melhor Envio quote adapter."""

    name = "melhor_envio"

    def __init__(
        self,
        token: str,
        *,
        base_url: str = DEFAULT_BASE_URL,
        timeout: float = 8.0,
    ) -> None:
        if not token:
            raise ShippingProviderError("melhor_envio token not configured")
        self._token = token
        self._base_url = base_url.rstrip("/")
        self._timeout = timeout

    async def quote(
        self,
        *,
        origin_cep: str,
        dest_cep: str,
        package: ShippingPackage,
    ) -> list[ShippingOption]:
        payload = {
            "from": {"postal_code": normalize_cep(origin_cep)},
            "to": {"postal_code": normalize_cep(dest_cep)},
            "package": {
                "weight": package.weight_kg,
                "width": package.width_cm,
                "height": package.height_cm,
                "length": package.length_cm,
            },
        }
        headers = {
            "Authorization": f"Bearer {self._token}",
            "Content-Type": "application/json",
            "Accept": "application/json",
            "User-Agent": "MotorDeVendas (suporte@motordevendas.com.br)",
        }
        try:
            async with httpx.AsyncClient(timeout=self._timeout) as client:
                resp = await client.post(
                    f"{self._base_url}/api/v2/me/shipment/calculate",
                    json=payload,
                    headers=headers,
                )
                resp.raise_for_status()
                data = resp.json()
        except (httpx.HTTPError, ValueError) as exc:
            logger.warning("melhor_envio_quote_failed", error=str(exc))
            raise ShippingProviderError(str(exc)) from exc

        return self._parse(data)

    @staticmethod
    def _parse(data: list[dict]) -> list[ShippingOption]:
        options: list[ShippingOption] = []
        for entry in data or []:
            # Entries carrying an "error" key are unavailable services.
            if entry.get("error") or entry.get("price") in (None, ""):
                continue
            try:
                cost = Decimal(str(entry["price"]))
            except Exception:
                continue
            options.append(
                ShippingOption(
                    service=str(entry.get("name", "")),
                    carrier=str((entry.get("company") or {}).get("name", "Melhor Envio")),
                    cost=cost,
                    days=int(entry.get("delivery_time") or 0),
                )
            )
        options.sort(key=lambda o: o.cost)
        return options
