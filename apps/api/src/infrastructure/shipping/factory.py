"""Resolve the active shipping provider and CEP lookup from configuration.

Provider selection is config-driven (``SHIPPING_PROVIDER``) with an optional
per-store override in ``store.settings`` (JSON key ``shipping_provider``). When a
real provider is selected but misconfigured, the factory falls back to the
deterministic fake so checkout never hard-fails on a freight outage.
"""

from __future__ import annotations

import json
from typing import TYPE_CHECKING

from apps.api.src.core.config import settings
from apps.api.src.core.logging import get_logger
from apps.api.src.infrastructure.shipping.base import ShippingProvider
from apps.api.src.infrastructure.shipping.cep import CepLookup, FakeCepLookup, ViaCepLookup
from apps.api.src.infrastructure.shipping.fake import FakeShippingProvider
from apps.api.src.infrastructure.shipping.melhor_envio import (
    SANDBOX_BASE_URL,
    MelhorEnvioProvider,
    ShippingProviderError,
)

if TYPE_CHECKING:
    from apps.api.src.infrastructure.db.models import Store

logger = get_logger(__name__)


def _store_settings(store: Store | None) -> dict:
    if store is None or not getattr(store, "settings", None):
        return {}
    try:
        parsed = json.loads(store.settings)
        return parsed if isinstance(parsed, dict) else {}
    except (ValueError, TypeError):
        return {}


def get_shipping_provider(store: Store | None = None) -> ShippingProvider:
    """Return the configured shipping provider, falling back to fake on error."""
    cfg = _store_settings(store)
    provider = str(cfg.get("shipping_provider") or settings.shipping_provider or "fake").lower()

    if provider == "melhor_envio":
        token = str(cfg.get("melhor_envio_token") or settings.melhor_envio_token or "")
        sandbox = bool(cfg.get("melhor_envio_sandbox", settings.melhor_envio_sandbox))
        try:
            if sandbox:
                return MelhorEnvioProvider(token, base_url=SANDBOX_BASE_URL)
            return MelhorEnvioProvider(token)
        except ShippingProviderError:
            logger.warning("shipping_provider_fallback", requested="melhor_envio")
            return FakeShippingProvider()

    return FakeShippingProvider()


def get_origin_cep(store: Store | None = None) -> str:
    """Resolve the shipping origin CEP (store override or global default)."""
    cfg = _store_settings(store)
    return str(
        cfg.get("origin_zip") or cfg.get("shipping_origin_cep") or settings.shipping_origin_cep
    )


def get_cep_lookup() -> CepLookup:
    """Return the CEP lookup; fake when running tests."""
    if settings.environment == "test":
        return FakeCepLookup()
    return ViaCepLookup()
