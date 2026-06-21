"""Payment provider factory.

Selects provider based on PAYMENT_PROVIDER environment variable.
"""

from __future__ import annotations

import json
from typing import Any

from apps.api.src.core.config import settings
from apps.api.src.core.production_checks import ProductionError
from apps.api.src.infrastructure.payments.base import PaymentProvider
from apps.api.src.infrastructure.payments.fake import FakePaymentProvider


def get_payment_provider(store: Any | None = None, *, method: str | None = None) -> PaymentProvider:
    """Return configured payment provider.

    Raises:
        ProductionError: If PAYMENT_PROVIDER=fake and ENVIRONMENT is production/staging.
        ValueError: If PAYMENT_PROVIDER is unknown.
    """
    provider_name = settings.payment_provider
    store_settings: dict[str, Any] = {}
    if store is not None and store.settings:
        try:
            store_settings = json.loads(store.settings)
        except (TypeError, json.JSONDecodeError):
            store_settings = {}

    if store is not None and method is not None:
        if method not in {"card", "pix", "boleto"}:
            raise ValueError(f"Unsupported payment method: {method}")

        provider_enabled = (
            store_settings.get("card_gateway_enabled")
            if method == "card"
            else store_settings.get("mercado_pago_enabled")
        )
        if store_settings.get("simulation_mode", True) and not provider_enabled:
            if settings.environment in ("production", "staging"):
                raise ProductionError("Store simulation mode is not allowed in production/staging")
            return FakePaymentProvider()

        if method == "card":
            if not store_settings.get("card_gateway_enabled"):
                raise RuntimeError("Stripe is not enabled for this store")
            if not store_settings.get("card_gateway_api_key"):
                raise RuntimeError("Stripe API key is not configured for this store")
            provider_name = "stripe"
        else:
            if not store_settings.get("mercado_pago_enabled"):
                raise RuntimeError("Mercado Pago is not enabled for this store")
            if not store_settings.get("mercado_pago_access_token"):
                raise RuntimeError("Mercado Pago access token is not configured for this store")
            provider_name = "mercado_pago"
    elif store_settings:
        provider_name = store_settings.get("payment_provider") or provider_name

    if provider_name == "fake":
        if settings.environment in ("production", "staging"):
            raise ProductionError("PAYMENT_PROVIDER=fake is not allowed in production/staging")
        return FakePaymentProvider()

    if provider_name == "mercado_pago":
        from apps.api.src.infrastructure.payments.mercado_pago import (  # type: ignore[import-not-found,no-any-return,import-untyped]
            MercadoPagoProvider,
        )

        return MercadoPagoProvider(store=store)  # type: ignore[no-any-return]

    if provider_name == "stripe":
        from apps.api.src.infrastructure.payments.stripe_checkout import (  # type: ignore[import-not-found,no-any-return,import-untyped]
            StripeCheckoutProvider,
        )

        return StripeCheckoutProvider(store=store)  # type: ignore[no-any-return]

    raise ValueError(f"Unknown PAYMENT_PROVIDER: {provider_name}")


def get_provider_by_name(name: str, store: Any | None = None) -> PaymentProvider:
    """Return payment provider by explicit name (for webhook routing).

    Unlike get_payment_provider(), this does NOT read global settings.
    It creates the provider matching the webhook URL path directly.

    Raises:
        ValueError: If name is unknown.
    """
    name = name.lower()

    if name == "fake":
        return FakePaymentProvider()

    if name == "mercado_pago":
        from apps.api.src.infrastructure.payments.mercado_pago import (  # type: ignore[import-not-found,no-any-return,import-untyped]
            MercadoPagoProvider,
        )

        return MercadoPagoProvider(store=store)  # type: ignore[no-any-return]

    if name == "stripe":
        from apps.api.src.infrastructure.payments.stripe_checkout import (  # type: ignore[import-not-found,no-any-return,import-untyped]
            StripeCheckoutProvider,
        )

        return StripeCheckoutProvider(store=store)  # type: ignore[no-any-return]

    raise ValueError(f"Unknown payment provider: {name}")
