from __future__ import annotations

from contextlib import asynccontextmanager
from typing import Any

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from prometheus_client import CONTENT_TYPE_LATEST, generate_latest
from sqlalchemy import text

from apps.api.src.core.config import settings
from apps.api.src.core.exceptions import AppException
from apps.api.src.core.logging import get_logger, setup_logging
from apps.api.src.core.telemetry import setup_telemetry
from apps.api.src.api.v1.router import api_router

logger = get_logger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI) -> Any:
    setup_logging()
    setup_telemetry()
    logger.info("thuram_api_started", version="0.1.0")
    yield
    logger.info("thuram_api_shutdown")


app = FastAPI(
    title="Thuram Cell API",
    description="Premium Ecommerce API for Thuram Cell",
    version="0.1.0",
    docs_url="/docs",
    redoc_url="/redoc",
    openapi_url="/openapi.json",
    lifespan=lifespan,
)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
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
@app.get("/health")
async def health_check() -> dict:
    return {"status": "healthy", "service": "thuram-cell-api"}


@app.get("/ready")
async def readiness_check() -> dict:
    from apps.api.src.core.database import engine

    try:
        async with engine.connect() as conn:
            await conn.execute(text("SELECT 1"))
        return {"status": "ready", "database": "connected"}
    except Exception as e:
        return JSONResponse(
            status_code=503, content={"status": "not_ready", "error": str(e)}
        )


@app.get("/metrics")
async def metrics() -> Any:
    from prometheus_client import REGISTRY

    return JSONResponse(
        content=generate_latest(REGISTRY).decode(),
        media_type=CONTENT_TYPE_LATEST,
    )
