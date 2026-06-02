from __future__ import annotations

import os as _os
from contextlib import asynccontextmanager
from typing import Any

from fastapi import FastAPI, Request, Depends
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from prometheus_client import CONTENT_TYPE_LATEST, generate_latest
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from apps.api.src.core.database import get_db

from apps.api.src.api.v1.router import api_router
from apps.api.src.core.config import settings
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

# Rate limiting middleware
@app.middleware("http")
async def rate_limit(request: Request, call_next):  # type: ignore[no-untyped-def]
    from apps.api.src.core.security import rate_limit_middleware

    blocked = await rate_limit_middleware(request)
    if blocked is not None:
        return blocked
    return await call_next(request)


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
    from apps.api.src.core.database import get_db
    from apps.api.src.infrastructure.db.models import Store

    result = await db.execute(
        select(Store).where((Store.domain == domain) | (Store.slug == domain))
    )
    store = result.scalar_one_or_none()
    if store and store.is_active:
        return JSONResponse(status_code=200, content={"allowed": True})
    return JSONResponse(status_code=404, content={"allowed": False})
