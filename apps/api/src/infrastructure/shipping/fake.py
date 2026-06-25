"""Deterministic shipping provider for dev/test.

Computes a plausible freight cost/ETA from CEP distance and package weight,
without any external call. Same inputs always yield the same options, so it is
safe to assert on in tests and usable as the default in local development.
"""

from __future__ import annotations

from decimal import Decimal

from apps.api.src.infrastructure.shipping.models import (
    ShippingOption,
    ShippingPackage,
    normalize_cep,
)


class FakeShippingProvider:
    """Distance/weight-based simulation of carrier quotes."""

    name = "fake"

    # Base price (R$) and per-kg surcharge for the cheapest service.
    _BASE_COST = Decimal("12.90")
    _PER_KG = Decimal("4.50")

    async def quote(
        self,
        *,
        origin_cep: str,
        dest_cep: str,
        package: ShippingPackage,
    ) -> list[ShippingOption]:
        origin = normalize_cep(origin_cep)
        dest = normalize_cep(dest_cep)

        # "Distance" proxy: difference of the leading region digits (0-9).
        region_gap = abs(int(origin[0]) - int(dest[0]))
        same_state = origin[:2] == dest[:2]

        weight_kg = Decimal(str(round(package.weight_kg, 3)))
        region_fee = Decimal(region_gap) * Decimal("3.20")
        weight_fee = self._PER_KG * weight_kg

        economic_cost = (self._BASE_COST + region_fee + weight_fee).quantize(Decimal("0.01"))
        economic_days = 2 if same_state else 4 + region_gap

        express_cost = (economic_cost * Decimal("1.8")).quantize(Decimal("0.01"))
        express_days = max(1, economic_days // 2)

        return [
            ShippingOption(
                service="Econômico",
                carrier="Simulado",
                cost=economic_cost,
                days=economic_days,
            ),
            ShippingOption(
                service="Expresso",
                carrier="Simulado",
                cost=express_cost,
                days=express_days,
            ),
        ]
