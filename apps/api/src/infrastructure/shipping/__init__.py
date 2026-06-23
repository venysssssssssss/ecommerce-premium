"""Shipping (freight) infrastructure: provider-agnostic quotes + CEP lookup."""

from apps.api.src.infrastructure.shipping.base import ShippingProvider
from apps.api.src.infrastructure.shipping.cep import (
    CepLookup,
    FakeCepLookup,
    ViaCepLookup,
)
from apps.api.src.infrastructure.shipping.factory import (
    get_cep_lookup,
    get_origin_cep,
    get_shipping_provider,
)
from apps.api.src.infrastructure.shipping.fake import FakeShippingProvider
from apps.api.src.infrastructure.shipping.melhor_envio import (
    MelhorEnvioProvider,
    ShippingProviderError,
)
from apps.api.src.infrastructure.shipping.models import (
    CepAddress,
    ShippingOption,
    ShippingPackage,
    normalize_cep,
)

__all__ = [
    "CepAddress",
    "CepLookup",
    "FakeCepLookup",
    "FakeShippingProvider",
    "MelhorEnvioProvider",
    "ShippingOption",
    "ShippingPackage",
    "ShippingProvider",
    "ShippingProviderError",
    "ViaCepLookup",
    "get_cep_lookup",
    "get_origin_cep",
    "get_shipping_provider",
    "normalize_cep",
]
