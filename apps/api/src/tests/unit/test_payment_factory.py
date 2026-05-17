"""Tests for payment provider factory."""

from __future__ import annotations

import pytest

from apps.api.src.core.config import Settings
from apps.api.src.core.production_checks import ProductionError
from apps.api.src.infrastructure.payments.factory import get_payment_provider
from apps.api.src.infrastructure.payments.fake import FakePaymentProvider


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
