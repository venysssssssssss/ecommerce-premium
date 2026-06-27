from __future__ import annotations

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # Environment
    environment: str = "development"  # development | test | staging | production

    # Application
    app_name: str = "FastShopping API"
    debug: bool = False
    api_secret_key: str = "dev-secret-key-change-in-production-min-32-chars!!"
    cors_origins: list[str] = ["http://localhost:3000", "http://localhost:3001", "http://localhost"]

    # Database
    database_url: str = "postgresql+asyncpg://fastshopping:fastshopping_secret_2026@localhost:5432/fastshopping"
    db_pool_size: int = 20
    db_max_overflow: int = 10
    db_pool_recycle: int = 1800  # recycle connections after 30 min (avoid stale)

    # Redis
    redis_url: str = "redis://localhost:6379/0"
    redis_cache_url: str = "redis://localhost:6379/1"
    redis_queue_url: str = "redis://localhost:6379/2"
    redis_password: str = ""

    # MinIO
    minio_endpoint: str = "localhost:9000"
    minio_access_key: str = "minioadmin"
    minio_secret_key: str = "minioadmin_secret_2026"
    minio_bucket: str = "fastshopping-media"
    minio_use_ssl: bool = False
    minio_public_url: str = "http://localhost:9000"

    # Meilisearch
    meili_host: str = "http://localhost:7700"
    meili_master_key: str = "meili_master_key_2026"

    # Notification Providers
    notification_provider_email: str = "fake"
    notification_provider_whatsapp: str = "fake"
    notification_provider_sms: str = "fake"
    notification_provider_telegram: str = "fake"

    # Mailpit (dev)
    mailpit_host: str = "localhost"
    mailpit_smtp_port: int = 1025

    # SMTP fallback for production email delivery
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_user: str = ""
    smtp_password: str = ""
    smtp_from_email: str = ""
    smtp_from_name: str = ""
    smtp_use_tls: bool = True
    smtp_use_ssl: bool = False

    # Store defaults
    store_name: str = "FAST SHOPPING"
    store_slug: str = "fast-shopping"

    # Admin defaults
    admin_email: str = "admin@fastshopping.com.br"
    admin_password: str = "Admin@2026!"

    # OpenTelemetry
    otel_exporter_otlp_endpoint: str = "http://localhost:4317"

    # Sentry error tracking (no-op when DSN empty)
    sentry_dsn: str = ""
    sentry_traces_sample_rate: float = 0.1
    sentry_profiles_sample_rate: float = 0.0

    # /metrics bearer token (open when empty, e.g. local dev; set in prod to block abuse)
    metrics_token: str = ""

    # Payments
    payment_provider: str = "fake"  # fake | mercado_pago | stripe

    # Mercado Pago
    mercado_pago_access_token: str = ""
    mercado_pago_webhook_secret: str = ""

    # Stripe
    stripe_secret_key: str = ""
    stripe_webhook_secret: str = ""
    stripe_price_starter: str = ""
    stripe_price_pro: str = ""
    stripe_price_premium: str = ""
    admin_app_url: str = "http://localhost:3001/admin"
    storefront_app_url: str = "http://localhost:3000"

    # Shipping
    shipping_provider: str = "fake"  # fake | melhor_envio
    shipping_origin_cep: str = "01001-000"
    melhor_envio_token: str = ""
    melhor_envio_sandbox: bool = True

    # ── OAuth social login ──
    oauth_enabled: bool = False
    google_client_id: str = ""
    google_client_secret: str = ""
    google_redirect_uri: str = "http://localhost:8000/api/v1/auth/oauth/google/callback"

    apple_client_id: str = ""  # Services ID
    apple_team_id: str = ""
    apple_key_id: str = ""
    apple_private_key: str = ""  # PEM contents (ES256)
    apple_redirect_uri: str = "http://localhost:8000/api/v1/auth/oauth/apple/callback"

    # ── Magic link (passwordless) ──
    magic_link_enabled: bool = True
    magic_link_ttl_seconds: int = 900  # 15 min


settings = Settings()
