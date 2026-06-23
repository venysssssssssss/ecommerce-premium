"""Server-side CEP (Brazilian postal code) lookup.

Used so freight calculation and address pre-fill do not depend solely on the
client-side ViaCEP call. ``ViaCepLookup`` hits the public ViaCEP API;
``FakeCepLookup`` returns a deterministic address for tests/offline dev.
"""

from __future__ import annotations

from typing import Protocol, runtime_checkable

import httpx

from apps.api.src.core.logging import get_logger
from apps.api.src.infrastructure.shipping.models import CepAddress, normalize_cep

logger = get_logger(__name__)

VIACEP_URL = "https://viacep.com.br/ws/{cep}/json/"


@runtime_checkable
class CepLookup(Protocol):
    async def lookup(self, cep: str) -> CepAddress | None: ...


class ViaCepLookup:
    """ViaCEP-backed lookup."""

    def __init__(self, timeout: float = 5.0) -> None:
        self._timeout = timeout

    async def lookup(self, cep: str) -> CepAddress | None:
        digits = normalize_cep(cep)
        try:
            async with httpx.AsyncClient(timeout=self._timeout) as client:
                resp = await client.get(VIACEP_URL.format(cep=digits))
                resp.raise_for_status()
                data = resp.json()
        except (httpx.HTTPError, ValueError) as exc:
            logger.warning("viacep_lookup_failed", cep=digits, error=str(exc))
            return None

        if data.get("erro"):
            return None
        return CepAddress(
            cep=digits,
            street=data.get("logradouro", ""),
            neighborhood=data.get("bairro", ""),
            city=data.get("localidade", ""),
            state=data.get("uf", ""),
        )


class FakeCepLookup:
    """Deterministic lookup for tests/offline dev."""

    async def lookup(self, cep: str) -> CepAddress | None:
        digits = normalize_cep(cep)
        return CepAddress(
            cep=digits,
            street="Rua de Teste",
            neighborhood="Centro",
            city="São Paulo",
            state="SP",
        )
