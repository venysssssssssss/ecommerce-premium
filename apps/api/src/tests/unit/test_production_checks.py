from __future__ import annotations

from pathlib import Path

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
    def test_production_rejects_incomplete_mercado_pago_configuration(self, missing: str) -> None:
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


def test_production_env_example_loads_after_placeholder_substitution(tmp_path, monkeypatch) -> None:
    """Keep .env.production.example aligned with Settings field names."""
    for key in (
        "ENVIRONMENT",
        "API_SECRET_KEY",
        "DATABASE_URL",
        "REDIS_URL",
        "REDIS_PASSWORD",
        "MINIO_SECRET_KEY",
        "MEILI_MASTER_KEY",
        "PAYMENT_PROVIDER",
        "MERCADO_PAGO_ACCESS_TOKEN",
        "MERCADO_PAGO_WEBHOOK_SECRET",
        "METRICS_TOKEN",
        "CORS_ORIGINS",
        "DEBUG",
    ):
        monkeypatch.delenv(key, raising=False)

    text = Path(".env.production.example").read_text()
    replacements = {
        "__CHANGE_ME_strong_redis_password__": "redis-prod-password-2026",
        "__CHANGE_ME_strong_metrics_token__": "metrics-prod-token-2026",
        "__CHANGE_ME_strong_password__": "strong-prod-password-2026",
        "__CHANGE_ME_min_32_chars__": "prod-secret-key-32-chars-minimum-2026",
        "__CHANGE_ME_webhook_secret__": "mp-webhook-secret",
        "__CHANGE_ME_live_token__": "APP_USR-live-token",
        "__CHANGE_ME_strong_key__": "meili-prod-key-2026",
        "__CHANGE_ME__": "prod-value",
    }
    for needle, value in replacements.items():
        text = text.replace(needle, value)

    env_file = tmp_path / ".env.production"
    env_file.write_text(text)

    settings = Settings(_env_file=env_file)

    assert settings.environment == "production"
    assert settings.debug is False
    assert settings.cors_origins == ["https://sualoja.com.br", "https://admin.sualoja.com.br"]
    assert settings.redis_url.startswith("redis://:redis-prod-password-2026@redis")
    assert settings.database_url.startswith("postgresql+asyncpg://fastshopping:")
    validate_production_settings(settings)
