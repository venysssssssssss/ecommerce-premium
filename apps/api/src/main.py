from __future__ import annotations

import gzip
import os as _os
from contextlib import asynccontextmanager
from typing import Any

from fastapi import Depends, FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from prometheus_client import CONTENT_TYPE_LATEST, generate_latest
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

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

    logger.info("fastshopping_api_started", version="0.1.0", environment=settings.environment)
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

    logger.info("fastshopping_api_shutdown")


_docs_enabled = _os.getenv("ENVIRONMENT", "development") != "production"

app = FastAPI(
    title="FAST SHOPPING API",
    description="Premium Ecommerce API for FAST SHOPPING",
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


class CSRFTokenMiddleware:
    """Reject state-changing requests that lack a custom header.

    Browsers enforce same-origin policy for custom headers: a cross-origin
    form POST or XHR cannot set X-Requested-With without a matching CORS
    Access-Control-Allow-Headers. This blocks CSRF attacks without cookies.
    """

    def __init__(self, app: Any) -> None:
        self.app = app

    async def __call__(self, scope: Any, receive: Any, send: Any) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        method = scope.get("method", "").upper()
        if method not in _SAFE_METHODS:
            # Check bypass conditions
            path = scope.get("path", "")
            if path.startswith("/api/v1/webhooks") or settings.environment == "test":
                await self.app(scope, receive, send)
                return

            has_csrf_header = False
            for k, _v in scope.get("headers", []):
                if k in (b"x-requested-with", b"x-csrf-token"):
                    has_csrf_header = True
                    break

            if not has_csrf_header:
                response = JSONResponse(
                    status_code=403,
                    content={
                        "error": "csrf.invalid",
                        "message": "Requisição rejeitada: cabeçalho anti-CSRF ausente. "
                        "Recarregue a página e tente novamente.",
                        "details": {},
                    },
                )
                await response(scope, receive, send)
                return

        await self.app(scope, receive, send)


# ── Response Compression Middleware ─────────────────────────────────────
# GZip responses > 1KB to reduce bandwidth for JSON-heavy admin endpoints.

_MIN_COMPRESS_SIZE = 1024  # 1KB


class GZipResponseMiddleware:
    """Compress JSON responses larger than 1KB with gzip."""

    def __init__(self, app: Any) -> None:
        self.app = app

    async def __call__(self, scope: Any, receive: Any, send: Any) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        accept_encoding = ""
        for k, v in scope.get("headers", []):
            if k == b"accept-encoding":
                accept_encoding = v.decode("latin-1")
                break

        if "gzip" not in accept_encoding.lower():
            await self.app(scope, receive, send)
            return

        response_start: dict[str, Any] | None = None
        body_buffer = b""
        is_json = False

        async def send_wrapper(message: dict[str, Any]) -> None:
            nonlocal response_start, body_buffer, is_json

            if message["type"] == "http.response.start":
                response_start = message
                headers = message.get("headers", [])
                for k, v in headers:
                    if k.lower() == b"content-type" and b"application/json" in v:
                        is_json = True
                        break
                if not is_json:
                    await send(message)

            elif message["type"] == "http.response.body" and is_json:
                body_buffer += message.get("body", b"")
                more_body = message.get("more_body", False)

                if more_body:
                    return

                if len(body_buffer) >= _MIN_COMPRESS_SIZE and response_start is not None:
                    compressed = gzip.compress(body_buffer)
                    old_headers = response_start.get("headers", [])
                    new_headers = []
                    for k, v in old_headers:
                        if k.lower() not in (b"content-length", b"content-encoding"):
                            new_headers.append((k, v))
                    new_headers.append((b"content-encoding", b"gzip"))
                    new_headers.append((b"content-length", str(len(compressed)).encode()))
                    new_headers.append((b"vary", b"Accept-Encoding"))

                    response_start["headers"] = new_headers

                    await send(response_start)
                    await send({
                        "type": "http.response.body",
                        "body": compressed,
                        "more_body": False,
                    })
                else:
                    if response_start is not None:
                        await send(response_start)
                    await send({
                        "type": "http.response.body",
                        "body": body_buffer,
                        "more_body": False,
                    })
            else:
                await send(message)

        await self.app(scope, receive, send_wrapper)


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
    status: dict[str, Any] = {"status": "healthy", "service": "fast-shopping-api", "checks": {}}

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
async def metrics(request: Request) -> Any:
    import secrets

    from prometheus_client import REGISTRY

    # Protect against abusive scraping: require a bearer token when configured.
    expected = settings.metrics_token
    if expected:
        auth = request.headers.get("authorization", "")
        token = (
            auth[len("Bearer ") :].strip()
            if auth.startswith("Bearer ")
            else request.query_params.get("token", "")
        )
        if not secrets.compare_digest(token, expected):
            return JSONResponse(status_code=401, content={"detail": "Unauthorized"})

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
