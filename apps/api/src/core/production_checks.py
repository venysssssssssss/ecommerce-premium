"""Production safety checks for settings.

Ensures no default secrets are used in production/staging environments.
"""

from __future__ import annotations

from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from apps.api.src.core.config import Settings


class ProductionError(Exception):
    """Fatal configuration error — boot must be refused."""


DEFAULT_API_SECRET = "dev-secret-key-change-in-production-min-32-chars!!"
DEFAULT_POSTGRES_PASSWORD = "fastshopping_secret_2026"
DEFAULT_MINIO_PASSWORD = "minioadmin_secret_2026"
DEFAULT_MEILI_KEY = "meili_master_key_2026"


def validate_production_settings(settings: Settings) -> None:
    """Validate that production environment has no default secrets.

    Raises ProductionError on first violation.
    """
    errors: list[str] = []

    if settings.environment not in ("production", "staging"):
        return

    # API secret key
    if settings.api_secret_key == DEFAULT_API_SECRET:
        errors.append("API_SECRET_KEY is still the default dev value")
    elif len(settings.api_secret_key) < 32:
        errors.append(
            f"API_SECRET_KEY must be at least 32 characters (got {len(settings.api_secret_key)})"
        )

    # Database password
    db_url = settings.database_url
    if ":fastshopping_secret_2026@" in db_url or f":{DEFAULT_POSTGRES_PASSWORD}@" in db_url:
        errors.append("POSTGRES_PASSWORD is still the default value")

    # MinIO
    if settings.minio_secret_key == DEFAULT_MINIO_PASSWORD:
        errors.append("MINIO_ROOT_PASSWORD is still the default value")

    # Meilisearch
    if settings.meili_master_key == DEFAULT_MEILI_KEY:
        errors.append("MEILI_MASTER_KEY is still the default value")

    # Payment provider (when fake is the only option, block in prod)
    payment_provider = getattr(settings, "payment_provider", "fake")
    if payment_provider == "fake":
        errors.append("PAYMENT_PROVIDER=fake is not allowed in production/staging")

    # Redis validation
    redis_url = settings.redis_url
    if "localhost" in redis_url or "127.0.0.1" in redis_url:
        errors.append("REDIS_URL points to localhost in production/staging")

    has_pass = False
    if "@" in redis_url:
        parts = redis_url.split("@")[0]
        if ":" in parts.replace("redis://", ""):
            has_pass = True
    if getattr(settings, "redis_password", None):
        has_pass = True

    if not has_pass:
        errors.append("Redis has no authentication password configured in production/staging")

    if errors:
        msg = "Production configuration errors:\n  - " + "\n  - ".join(errors)
        raise ProductionError(msg)
