"""Unit tests for the shipping adapter (Sprint 02 §2).

Provider-agnostic behaviour is asserted against the deterministic fake; the real
Melhor Envio adapter is exercised at the parsing/validation boundary without any
network call (mock tests, per the agreed approach).
"""

from __future__ import annotations

from decimal import Decimal

import pytest

from apps.api.src.infrastructure.shipping import (
    FakeShippingProvider,
    MelhorEnvioProvider,
    ShippingPackage,
    ShippingProviderError,
    normalize_cep,
)
from apps.api.src.infrastructure.shipping.melhor_envio import SANDBOX_BASE_URL


def test_normalize_cep_strips_formatting() -> None:
    assert normalize_cep("01001-000") == "01001000"
    assert normalize_cep(" 20040.002 ") == "20040002"


@pytest.mark.parametrize("bad", ["", "123", "abcdefgh", "1234567"])
def test_normalize_cep_rejects_invalid(bad: str) -> None:
    with pytest.raises(ValueError):
        normalize_cep(bad)


@pytest.mark.asyncio
async def test_fake_provider_is_deterministic_and_sorted() -> None:
    provider = FakeShippingProvider()
    pkg = ShippingPackage(weight_grams=1500)

    first = await provider.quote(origin_cep="01001-000", dest_cep="20040-002", package=pkg)
    second = await provider.quote(origin_cep="01001-000", dest_cep="20040-002", package=pkg)

    assert [o.as_dict() for o in first] == [o.as_dict() for o in second]
    assert len(first) == 2
    assert all(o.cost > Decimal("0") for o in first)
    assert all(o.days > 0 for o in first)
    # Express is pricier but faster than economic.
    economic, express = first
    assert express.cost > economic.cost
    assert express.days <= economic.days


@pytest.mark.asyncio
async def test_fake_provider_far_route_costs_more() -> None:
    provider = FakeShippingProvider()
    pkg = ShippingPackage(weight_grams=500)
    near = await provider.quote(origin_cep="01001000", dest_cep="01002000", package=pkg)
    far = await provider.quote(origin_cep="01001000", dest_cep="90000000", package=pkg)
    assert far[0].cost > near[0].cost


def test_melhor_envio_requires_token() -> None:
    with pytest.raises(ShippingProviderError):
        MelhorEnvioProvider("")


def test_melhor_envio_parse_skips_unavailable_and_sorts() -> None:
    raw = [
        {"name": "SEDEX", "price": "32.50", "delivery_time": 2, "company": {"name": "Correios"}},
        {"name": "PAC", "price": "18.90", "delivery_time": 6, "company": {"name": "Correios"}},
        {"name": "Falha", "error": "indisponível"},
        {"name": "SemPreco"},
    ]
    options = MelhorEnvioProvider._parse(raw)
    assert [o.service for o in options] == ["PAC", "SEDEX"]
    assert options[0].cost == Decimal("18.90")
    assert options[0].days == 6
    assert options[0].carrier == "Correios"


def test_melhor_envio_sandbox_base_url() -> None:
    provider = MelhorEnvioProvider("token", base_url=SANDBOX_BASE_URL)
    assert provider._base_url == SANDBOX_BASE_URL
