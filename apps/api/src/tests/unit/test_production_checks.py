from __future__ import annotations

import pytest

from apps.api.src.core.config import Settings
from apps.api.src.core.production_checks import (
    ProductionError,
    validate_production_settings,
)


class TestValidateProductionSettings:
    """Ensure production/staging reject default secrets."""

    def test_development_passes_with_defaults(self) -> None:
        """Development environment must NOT reject default secrets."""
        settings = Settings(environment="development")
        # Should not raise
        validate_production_settings(settings)

    def test_test_passes_with_defaults(self) -> None:
        settings = Settings(environment="test")
        validate_production_settings(settings)  # should not raise

    def test_production_rejects_default_api_secret(self) -> None:
        settings = Settings(
            environment="production",
            api_secret_key="dev-secret-key-change-in-production-min-32-chars!!",
            postgres_password="strong_pg_pass_2026!",
            minio_secret_key="strong_minio_pass_2026!",
            meili_master_key="strong_meili_key_2026!",
            payment_provider="mercado_pago",
        )
        with pytest.raises(ProductionError, match="API_SECRET_KEY"):
            validate_production_settings(settings)

    def test_production_rejects_short_api_secret(self) -> None:
        settings = Settings(
            environment="production",
            api_secret_key="short",
            postgres_password="strong_pg_pass_2026!",
            minio_secret_key="strong_minio_pass_2026!",
            meili_master_key="strong_meili_key_2026!",
            payment_provider="mercado_pago",
        )
        with pytest.raises(ProductionError, match="API_SECRET_KEY"):
            validate_production_settings(settings)

    def test_production_rejects_default_postgres_password(self) -> None:
        settings = Settings(
            environment="production",
            api_secret_key="a-strong-32-char-secret-key-here!!",
            database_url="postgresql+asyncpg://fastshopping:fastshopping_secret_2026@localhost:5432/db",
            minio_secret_key="strong_minio_pass_2026!",
            meili_master_key="strong_meili_key_2026!",
            payment_provider="mercado_pago",
        )
        with pytest.raises(ProductionError, match="POSTGRES_PASSWORD"):
            validate_production_settings(settings)

    def test_staging_rejects_default_minio_password(self) -> None:
        settings = Settings(
            environment="staging",
            api_secret_key="a-strong-32-char-secret-key-here!!",
            database_url="postgresql+asyncpg://user:strong_pass@localhost:5432/db",
            minio_secret_key="minioadmin_secret_2026",
            meili_master_key="strong_meili_key_2026!",
            payment_provider="stripe",
        )
        with pytest.raises(ProductionError, match="MINIO_ROOT_PASSWORD"):
            validate_production_settings(settings)

    def test_production_rejects_default_meili_key(self) -> None:
        settings = Settings(
            environment="production",
            api_secret_key="a-strong-32-char-secret-key-here!!",
            database_url="postgresql+asyncpg://user:strong_pass@localhost:5432/db",
            minio_secret_key="strong_minio_pass_2026!",
            meili_master_key="meili_master_key_2026",
            payment_provider="stripe",
        )
        with pytest.raises(ProductionError, match="MEILI_MASTER_KEY"):
            validate_production_settings(settings)

    def test_production_rejects_fake_payment_provider(self) -> None:
        settings = Settings(
            environment="production",
            api_secret_key="a-strong-32-char-secret-key-here!!",
            database_url="postgresql+asyncpg://user:strong_pass@localhost:5432/db",
            minio_secret_key="strong_minio_pass_2026!",
            meili_master_key="strong_meili_key_2026!",
            payment_provider="fake",
        )
        with pytest.raises(ProductionError, match="PAYMENT_PROVIDER"):
            validate_production_settings(settings)

    def test_production_passes_with_all_valid(self) -> None:
        settings = Settings(
            environment="production",
            api_secret_key="a-strong-32-char-secret-key-here!!",
            database_url="postgresql+asyncpg://user:strong_pass@localhost:5432/db",
            minio_secret_key="strong_minio_pass_2026!",
            meili_master_key="strong_meili_key_2026!",
            payment_provider="stripe",
            stripe_secret_key="sk_live_valid",
            stripe_webhook_secret="whsec_valid",
            redis_url="redis://:strong_redis_pass@redis-prod:6379/0",
            metrics_token="strong_metrics_token_2026!",
        )
        # Should not raise
        validate_production_settings(settings)

    def test_production_rejects_missing_metrics_token(self) -> None:
        settings = Settings(
            environment="production",
            api_secret_key="a-strong-32-char-secret-key-here!!",
            database_url="postgresql+asyncpg://user:strong_pass@postgres-prod:5432/db",
            minio_secret_key="strong_minio_pass_2026!",
            meili_master_key="strong_meili_key_2026!",
            payment_provider="stripe",
            stripe_secret_key="sk_live_valid",
            stripe_webhook_secret="whsec_valid",
            redis_url="redis://:strong_redis_pass@redis-prod:6379/0",
            metrics_token="",
        )
        with pytest.raises(ProductionError, match="METRICS_TOKEN"):
            validate_production_settings(settings)

    @pytest.mark.parametrize("missing", ["stripe_secret_key", "stripe_webhook_secret"])
    def test_production_rejects_incomplete_stripe_configuration(self, missing: str) -> None:
        values = {
            "stripe_secret_key": "sk_live_valid",
            "stripe_webhook_secret": "whsec_valid",
        }
        values[missing] = ""
        settings = Settings(
            environment="production",
            api_secret_key="a-strong-32-char-secret-key-here!!",
            database_url="postgresql+asyncpg://user:strong_pass@postgres-prod:5432/db",
            minio_secret_key="strong_minio_pass_2026!",
            meili_master_key="strong_meili_key_2026!",
            payment_provider="stripe",
            redis_url="redis://:strong_redis_pass@redis-prod:6379/0",
            **values,
        )

        with pytest.raises(ProductionError, match=missing.upper()):
            validate_production_settings(settings)

    @pytest.mark.parametrize(
        "missing", ["mercado_pago_access_token", "mercado_pago_webhook_secret"]
    )
    def test_production_rejects_incomplete_mercado_pago_configuration(
        self, missing: str
    ) -> None:
        values = {
            "mercado_pago_access_token": "APP_USR-live",
            "mercado_pago_webhook_secret": "mp-secret",
        }
        values[missing] = ""
        settings = Settings(
            environment="production",
            api_secret_key="a-strong-32-char-secret-key-here!!",
            database_url="postgresql+asyncpg://user:strong_pass@postgres-prod:5432/db",
            minio_secret_key="strong_minio_pass_2026!",
            meili_master_key="strong_meili_key_2026!",
            payment_provider="mercado_pago",
            redis_url="redis://:strong_redis_pass@redis-prod:6379/0",
            **values,
        )

        with pytest.raises(ProductionError, match=missing.upper()):
            validate_production_settings(settings)
