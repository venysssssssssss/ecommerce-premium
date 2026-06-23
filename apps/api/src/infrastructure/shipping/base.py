"""Shipping provider port."""

from __future__ import annotations

from typing import Protocol, runtime_checkable

from apps.api.src.infrastructure.shipping.models import ShippingOption, ShippingPackage


@runtime_checkable
class ShippingProvider(Protocol):
    """Freight quote port. Implementations talk to a real carrier or simulate."""

    name: str

    async def quote(
        self,
        *,
        origin_cep: str,
        dest_cep: str,
        package: ShippingPackage,
    ) -> list[ShippingOption]:
        """Return available freight options for the route, cheapest first."""
        ...
