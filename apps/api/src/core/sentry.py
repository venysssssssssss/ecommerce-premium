"""Sentry error tracking — DSN-guarded, no-op in dev/test when unconfigured.

S4.3.1c: Errors captured with full stack trace across the API. The Next.js
admin/storefront apps initialize Sentry separately via @sentry/nextjs.
"""

from __future__ import annotations

from apps.api.src.core.config import settings
from apps.api.src.core.logging import get_logger

logger = get_logger(__name__)


def setup_sentry() -> None:
    """Initialize Sentry if a DSN is configured. Safe no-op otherwise."""
    if not settings.sentry_dsn:
        return

    try:
        import sentry_sdk
        from sentry_sdk.integrations.fastapi import FastApiIntegration
        from sentry_sdk.integrations.starlette import StarletteIntegration
    except ImportError:
        logger.warning("sentry_sdk_not_installed", dsn_configured=True)
        return

    sentry_sdk.init(
        dsn=settings.sentry_dsn,
        environment=settings.environment,
        release="fast-shopping-api@0.1.0",
        traces_sample_rate=settings.sentry_traces_sample_rate,
        profiles_sample_rate=settings.sentry_profiles_sample_rate,
        integrations=[StarletteIntegration(), FastApiIntegration()],
        send_default_pii=False,
    )
    logger.info("sentry_initialized", environment=settings.environment)
