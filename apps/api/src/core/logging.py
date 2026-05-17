from __future__ import annotations

import json
import logging
import sys
import time
import uuid as _uuid
from contextvars import ContextVar
from typing import Any

import structlog

# ============================================================
# Correlation ID
# ============================================================

correlation_id_var: ContextVar[str] = ContextVar("correlation_id", default="")


def get_correlation_id() -> str:
    cid = correlation_id_var.get()
    if not cid:
        cid = _uuid.uuid4().hex[:16]
        correlation_id_var.set(cid)
    return cid


def set_correlation_id(cid: str) -> None:
    correlation_id_var.set(cid)


# ============================================================
# JSON Structured Formatter (for stdout)
# ============================================================


class JSONFormatter(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:
        entry: dict[str, Any] = {
            "ts": time.strftime("%Y-%m-%dT%H:%M:%S.000Z", time.gmtime()),
            "level": record.levelname,
            "logger": record.name,
            "msg": record.getMessage(),
            "correlation_id": get_correlation_id(),
            "module": record.module,
            "line": record.lineno,
        }
        for key in (
            "request_id",
            "user_id",
            "ip_address",
            "method",
            "path",
            "status_code",
            "duration_ms",
        ):
            if hasattr(record, key):
                entry[key] = getattr(record, key)
        if record.exc_info and record.exc_info != (None, None, None):
            entry["exception"] = self.formatException(record.exc_info)
        return json.dumps(entry, ensure_ascii=False)


# ============================================================
# Structlog Setup (existing + JSON fallback)
# ============================================================


def setup_logging(json_output: bool = False) -> None:
    if json_output:
        handler = logging.StreamHandler(sys.stdout)
        handler.setFormatter(JSONFormatter())
        root = logging.getLogger()
        root.setLevel(logging.INFO)
        for h in root.handlers[:]:
            root.removeHandler(h)
        root.addHandler(handler)
        logging.getLogger("sqlalchemy.engine").setLevel(logging.WARNING)
        logging.getLogger("uvicorn.access").setLevel(logging.WARNING)
    else:
        structlog.configure(
            processors=[
                structlog.contextvars.merge_contextvars,
                structlog.stdlib.filter_by_level,
                structlog.stdlib.add_logger_name,
                structlog.stdlib.add_log_level,
                structlog.stdlib.PositionalArgumentsFormatter(),
                structlog.processors.TimeStamper(fmt="iso"),
                structlog.processors.StackInfoRenderer(),
                structlog.processors.format_exc_info,
                structlog.processors.UnicodeDecoder(),
                structlog.dev.ConsoleRenderer(),
            ],
            wrapper_class=structlog.stdlib.BoundLogger,
            context_class=dict,
            logger_factory=structlog.stdlib.LoggerFactory(),
            cache_logger_on_first_use=True,
        )


def get_logger(name: str | None = None) -> structlog.stdlib.BoundLogger:
    return structlog.get_logger(name or __name__)  # type: ignore[no-any-return]


# ============================================================
# Request Logging Middleware
# ============================================================


async def log_request_middleware(  # type: ignore[no-untyped-def]
    request,
    call_next,
):
    logger = get_logger("http")

    cid = request.headers.get("X-Correlation-ID", "")
    if cid:
        set_correlation_id(cid)

    start = time.perf_counter()
    response = await call_next(request)
    duration = (time.perf_counter() - start) * 1000

    logger.info(
        "request",
        method=request.method,
        path=request.url.path,
        status_code=response.status_code,
        duration_ms=round(duration, 2),
        ip_address=request.client.host if request.client else "",
        correlation_id=get_correlation_id(),
    )

    response.headers["X-Correlation-ID"] = get_correlation_id()
    return response
