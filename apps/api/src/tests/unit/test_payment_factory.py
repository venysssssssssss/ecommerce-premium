"""Tests for payment provider factory."""

from __future__ import annotations

import json

import pytest

from apps.api.src.core.config import Settings
from apps.api.src.core.production_checks import ProductionError
from apps.api.src.core.security import encrypt_value
from apps.api.src.infrastructure.payments.factory import get_payment_provider
from apps.api.src.infrastructure.payments.fake import FakePaymentProvider
from apps.api.src.infrastructure.payments.mercado_pago import MercadoPagoProvider
from apps.api.src.infrastructure.payments.stripe_checkout import StripeCheckoutProvider


class TestPaymentProviderFactory:
    """Provider selection based on PAYMENT_PROVIDER + ENVIRONMENT."""

    def test_fake_in_development(self, monkeypatch) -> None:
        monkeypatch.setattr(
            "apps.api.src.infrastructure.payments.factory.settings",
            Settings(environment="development", payment_provider="fake"),
        )
        provider = get_payment_provider()
        assert isinstance(provider, FakePaymentProvider)

    def test_fake_in_test(self, monkeypatch) -> None:
        monkeypatch.setattr(
            "apps.api.src.infrastructure.payments.factory.settings",
            Settings(environment="test", payment_provider="fake"),
        )
        provider = get_payment_provider()
        assert isinstance(provider, FakePaymentProvider)

    def test_fake_blocked_in_production(self, monkeypatch) -> None:
        monkeypatch.setattr(
            "apps.api.src.infrastructure.payments.factory.settings",
            Settings(environment="production", payment_provider="fake"),
        )
        with pytest.raises(ProductionError, match="fake"):
            get_payment_provider()

    def test_fake_blocked_in_staging(self, monkeypatch) -> None:
        monkeypatch.setattr(
            "apps.api.src.infrastructure.payments.factory.settings",
            Settings(environment="staging", payment_provider="fake"),
        )
        with pytest.raises(ProductionError, match="fake"):
            get_payment_provider()

    def test_unknown_provider_raises(self, monkeypatch) -> None:
        monkeypatch.setattr(
            "apps.api.src.infrastructure.payments.factory.settings",
            Settings(environment="development", payment_provider="unknown_x"),
        )
        with pytest.raises(ValueError, match="Unknown PAYMENT_PROVIDER"):
            get_payment_provider()

    @pytest.mark.parametrize("method", ["pix", "boleto"])
    def test_store_routes_pix_and_boleto_to_mercado_pago(self, monkeypatch, method) -> None:
        monkeypatch.setattr(
            "apps.api.src.infrastructure.payments.factory.settings",
            Settings(
                environment="development",
                payment_provider="stripe",
                mercado_pago_access_token="APP_USR-test",
            ),
        )
        store = type(
            "Store",
            (),
            {
                "settings": json.dumps(
                    {
                        "simulation_mode": False,
                        "mercado_pago_enabled": True,
                        "mercado_pago_access_token": encrypt_value("APP_USR-store"),
                    }
                )
            },
        )()

        provider = get_payment_provider(store, method=method)

        assert isinstance(provider, MercadoPagoProvider)
        assert provider.provider_name == "mercado_pago"

    def test_store_routes_card_to_stripe(self, monkeypatch) -> None:
        monkeypatch.setattr(
            "apps.api.src.infrastructure.payments.factory.settings",
            Settings(
                environment="development",
                payment_provider="mercado_pago",
                stripe_secret_key="sk_test_123",
            ),
        )
        store = type(
            "Store",
            (),
            {
                "settings": json.dumps(
                    {
                        "simulation_mode": False,
                        "card_gateway_enabled": True,
                        "card_gateway_api_key": encrypt_value("sk_test_store"),
                    }
                )
            },
        )()

        provider = get_payment_provider(store, method="card")

        assert isinstance(provider, StripeCheckoutProvider)
        assert provider.provider_name == "stripe"

    def test_store_simulation_mode_uses_fake_provider(self, monkeypatch) -> None:
        monkeypatch.setattr(
            "apps.api.src.infrastructure.payments.factory.settings",
            Settings(
                environment="development",
                payment_provider="stripe",
                stripe_secret_key="sk_test",
            ),
        )
        store = type("Store", (), {"settings": json.dumps({"simulation_mode": True})})()

        assert isinstance(get_payment_provider(store, method="card"), FakePaymentProvider)

    def test_enabled_provider_uses_real_sandbox_credentials(self, monkeypatch) -> None:
        monkeypatch.setattr(
            "apps.api.src.infrastructure.payments.factory.settings",
            Settings(environment="development", payment_provider="fake"),
        )
        store = type(
            "Store",
            (),
            {
                "settings": json.dumps(
                    {
                        "simulation_mode": True,
                        "card_gateway_enabled": True,
                        "card_gateway_api_key": encrypt_value("sk_test_store"),
                    }
                )
            },
        )()

        assert isinstance(get_payment_provider(store, method="card"), StripeCheckoutProvider)

    def test_store_rejects_disabled_provider(self, monkeypatch) -> None:
        monkeypatch.setattr(
            "apps.api.src.infrastructure.payments.factory.settings",
            Settings(environment="development", payment_provider="fake"),
        )
        store = type(
            "Store",
            (),
            {"settings": json.dumps({"simulation_mode": False, "mercado_pago_enabled": False})},
        )()

        with pytest.raises(RuntimeError, match="Mercado Pago is not enabled"):
            get_payment_provider(store, method="pix")

    def test_store_rejects_unknown_payment_method(self, monkeypatch) -> None:
        monkeypatch.setattr(
            "apps.api.src.infrastructure.payments.factory.settings",
            Settings(environment="development", payment_provider="fake"),
        )
        store = type("Store", (), {"settings": json.dumps({"simulation_mode": False})})()

        with pytest.raises(ValueError, match="Unsupported payment method"):
            get_payment_provider(store, method="cash")
