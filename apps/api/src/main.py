from __future__ import annotations

import gzip
import os as _os
from contextlib import asynccontextmanager
from typing import Any

from fastapi import Depends, FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, Response
from prometheus_client import CONTENT_TYPE_LATEST, generate_latest
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession
from starlette.middleware.base import BaseHTTPMiddleware

from apps.api.src.api.v1.router import api_router
from apps.api.src.core.config import settings
from apps.api.src.core.database import get_db
from apps.api.src.core.exceptions import AppException
from apps.api.src.core.logging import get_logger, setup_logging
from apps.api.src.core.telemetry import setup_telemetry

logger = get_logger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI) -> Any:
    setup_logging()
    setup_telemetry()

    from apps.api.src.core.sentry import setup_sentry

    setup_sentry()

    # Validate production settings (fail-fast on default secrets)
    from apps.api.src.core.production_checks import validate_production_settings

    validate_production_settings(settings)

    logger.info("thuram_api_started", version="0.1.0", environment=settings.environment)
    yield

    # Graceful shutdown: drain by closing shared resources so a SIGTERM/preStop
    # cleanly returns connections instead of leaking them on replica rollout.
    from apps.api.src.core import auth_store
    from apps.api.src.core.database import dispose_engine

    try:
        await auth_store.close()
    except Exception as exc:  # noqa: BLE001 — shutdown must not raise
        logger.warning("auth_store_close_failed", error=str(exc))
    try:
        await dispose_engine()
    except Exception as exc:  # noqa: BLE001
        logger.warning("engine_dispose_failed", error=str(exc))

    logger.info("thuram_api_shutdown")


_docs_enabled = _os.getenv("ENVIRONMENT", "development") != "production"

app = FastAPI(
    title="Thuram Cell API",
    description="Premium Ecommerce API for Thuram Cell",
    version="0.1.0",
    docs_url="/docs" if _docs_enabled else None,
    redoc_url="/redoc" if _docs_enabled else None,
    openapi_url="/openapi.json" if _docs_enabled else None,
    lifespan=lifespan,
)

# ── CSRF Protection Middleware ──────────────────────────────────────────
# Require a custom header (X-Requested-With or X-CSRF-Token) for all
# state-changing methods. Read-only methods (GET, HEAD, OPTIONS) are exempt.
# This leverages the browser same-origin policy: cross-site requests cannot
# set custom headers without CORS preflight approval.

_SAFE_METHODS = frozenset({"GET", "HEAD", "OPTIONS"})


class CSRFTokenMiddleware(BaseHTTPMiddleware):
    """Reject state-changing requests that lack a custom header.

    Browsers enforce same-origin policy for custom headers: a cross-origin
    form POST or XHR cannot set X-Requested-With without a matching CORS
    Access-Control-Allow-Headers. This blocks CSRF attacks without cookies.
    """

    async def dispatch(self, request: Request, call_next):  # type: ignore[no-untyped-def]
        if request.method.upper() not in _SAFE_METHODS:
            has_csrf_header = (
                request.headers.get("X-Requested-With") is not None
                or request.headers.get("X-CSRF-Token") is not None
            )
            if not has_csrf_header:
                return JSONResponse(
                    status_code=403,
                    content={
                        "error": "csrf.invalid",
                        "message": "Requisição rejeitada: cabeçalho anti-CSRF ausente. "
                        "Recarregue a página e tente novamente.",
                        "details": {},
                    },
                )
        return await call_next(request)


# ── Response Compression Middleware ─────────────────────────────────────
# GZip responses > 1KB to reduce bandwidth for JSON-heavy admin endpoints.

_MIN_COMPRESS_SIZE = 1024  # 1KB


class GZipResponseMiddleware(BaseHTTPMiddleware):
    """Compress JSON responses larger than 1KB with gzip."""

    async def dispatch(self, request: Request, call_next):  # type: ignore[no-untyped-def]
        response = await call_next(request)

        # Only compress JSON responses with Content-Type application/json
        content_type = response.headers.get("content-type", "")
        if "application/json" not in content_type:
            return response

        # Check Accept-Encoding for gzip support
        accept_encoding = request.headers.get("accept-encoding", "")
        if "gzip" not in accept_encoding.lower():
            return response

        # Read the body
        body = b""
        if hasattr(response, "body"):
            body = response.body  # type: ignore[union-attr]
        elif hasattr(response, "raw_headers"):
            # StreamingResponse — do not compress
            return response

        if len(body) < _MIN_COMPRESS_SIZE:
            return response

        compressed = gzip.compress(body)
        return Response(
            content=compressed,
            status_code=response.status_code,
            headers={
                **{k: v for k, v in response.headers.items() if k.lower() != "content-length"},
                "Content-Encoding": "gzip",
                "Content-Length": str(len(compressed)),
                "Vary": "Accept-Encoding",
            },
        )


# Rate limiting middleware
@app.middleware("http")
async def rate_limit(request: Request, call_next):  # type: ignore[no-untyped-def]
    from apps.api.src.core.security import rate_limit_middleware

    blocked = await rate_limit_middleware(request)
    if blocked is not None:
        return blocked
    return await call_next(request)


# Add CSRF protection middleware
app.add_middleware(CSRFTokenMiddleware)

# Add gzip compression middleware
app.add_middleware(GZipResponseMiddleware)


# CORS — added last so it is the OUTERMOST middleware and its headers are applied
# even to short-circuited responses (e.g. 429 from the rate limiter above).
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=[
        "Authorization",
        "Content-Type",
        "X-Store-Slug",
        "X-Tenant-Id",
        "Idempotency-Key",
        "X-Correlation-Id",
        "X-Requested-With",
        "X-CSRF-Token",
    ],
)


# Include API router
app.include_router(api_router, prefix="/api/v1")


# Exception handler
@app.exception_handler(AppException)
async def app_exception_handler(request: Request, exc: AppException) -> JSONResponse:
    return JSONResponse(
        status_code=exc.status_code,
        content={
            "error": exc.code.value,
            "message": exc.message,
            "details": exc.details,
        },
    )


# Health / Metrics
@app.get("/health", tags=["health"])
async def health_check() -> dict[str, Any]:
    status: dict[str, Any] = {"status": "healthy", "service": "thuram-cell-api", "checks": {}}

    # DB
    try:
        from apps.api.src.core.database import engine

        async with engine.connect() as conn:
            await conn.execute(text("SELECT 1"))
        status["checks"]["database"] = "ok"
    except Exception as e:
        status["checks"]["database"] = f"error: {e}"
        status["status"] = "degraded"

    # Redis
    try:
        import redis.asyncio as aioredis

        from apps.api.src.core.config import settings

        r = await aioredis.from_url(settings.redis_url)
        await r.ping()
        await r.aclose()
        status["checks"]["redis"] = "ok"
    except Exception as e:
        status["checks"]["redis"] = f"error: {e}"
        status["status"] = "degraded"

    # Meilisearch
    try:
        from meilisearch import Client as MeiliClient

        from apps.api.src.core.config import settings

        client = MeiliClient(settings.meili_host, settings.meili_master_key)
        client.health()
        status["checks"]["meilisearch"] = "ok"
    except Exception as e:
        status["checks"]["meilisearch"] = f"error: {e}"
        status["status"] = "degraded"

    return status


@app.get("/ready", response_model=None, tags=["health"])
async def readiness_check() -> dict[str, Any] | JSONResponse:
    from apps.api.src.core.database import engine

    try:
        async with engine.connect() as conn:
            await conn.execute(text("SELECT 1"))
        return {"status": "ready", "database": "connected"}
    except Exception as e:
        return JSONResponse(status_code=503, content={"status": "not_ready", "error": str(e)})


@app.get("/health/ready", response_model=None, tags=["health"])
async def health_ready() -> dict[str, Any] | JSONResponse:
    return await readiness_check()


@app.get("/health/deep", tags=["health"])
async def health_deep() -> dict[str, Any]:
    return await health_check()


@app.get("/metrics", tags=["observability"])
async def metrics() -> Any:
    from prometheus_client import REGISTRY

    return JSONResponse(
        content=generate_latest(REGISTRY).decode(),
        media_type=CONTENT_TYPE_LATEST,
    )


@app.get("/api/v1/public/domains/check", tags=["public"])
async def check_domain(
    domain: str,
    db: AsyncSession = Depends(get_db),
) -> JSONResponse:
    from sqlalchemy import select

    from apps.api.src.infrastructure.db.models import Store

    result = await db.execute(
        select(Store).where((Store.domain == domain) | (Store.slug == domain))
    )
    store = result.scalar_one_or_none()
    if store and store.is_active:
        return JSONResponse(status_code=200, content={"allowed": True})
    return JSONResponse(status_code=404, content={"allowed": False})
