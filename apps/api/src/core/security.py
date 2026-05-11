from __future__ import annotations

import hashlib
import hmac
import json
import time
from datetime import UTC, datetime, timedelta
from typing import Any
from uuid import uuid4

from fastapi import Request
from fastapi.responses import JSONResponse
from jose import jwt

from apps.api.src.core.config import settings

# ============================================================
# JWT Auth (existing)
# ============================================================

ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 30
REFRESH_TOKEN_EXPIRE_DAYS = 7


def create_access_token(
    subject: str,
    extra_claims: dict | None = None,
    expires_delta: timedelta | None = None,
) -> str:
    now = datetime.now(UTC)
    expire = now + (expires_delta or timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES))
    claims = {
        "sub": subject,
        "iat": now,
        "exp": expire,
        "jti": uuid4().hex,
    }
    if extra_claims:
        claims.update(extra_claims)
    return jwt.encode(claims, settings.api_secret_key, algorithm=ALGORITHM)


def verify_token(token: str) -> dict:
    return jwt.decode(token, settings.api_secret_key, algorithms=[ALGORITHM])


def generate_idempotency_key() -> str:
    return f"idem_{uuid4().hex}"


# ============================================================
# RBAC
# ============================================================

ROLES: dict[str, set[str]] = {
    "admin": {"manage_products", "manage_categories", "manage_brands", "manage_orders",
              "manage_promotions", "manage_inventory", "manage_users", "manage_settings",
              "view_audit_logs", "export_data", "view_dashboard", "view_customers"},
    "manager": {"manage_products", "manage_categories", "manage_brands", "manage_orders",
                "manage_promotions", "manage_inventory", "view_dashboard", "view_customers",
                "export_data"},
    "operator": {"manage_orders", "manage_inventory", "view_dashboard"},
    "analyst": {"view_dashboard", "view_customers", "export_data", "view_audit_logs"},
    "support": {"view_customers", "manage_orders"},
    "marketing": {"manage_promotions", "view_dashboard"},
    "customer": set(),
}

ROLE_HIERARCHY: dict[str, list[str]] = {
    "admin": ["manager", "operator", "analyst", "support", "marketing", "customer"],
    "manager": ["operator", "analyst", "support", "marketing", "customer"],
    "operator": ["customer"],
    "analyst": ["customer"],
    "support": ["customer"],
    "marketing": ["customer"],
    "customer": [],
}


def has_permission(role: str, permission: str) -> bool:
    """Check if a role has a specific permission (including inherited roles)."""
    if role not in ROLES:
        return False
    if permission in ROLES[role]:
        return True
    for inherited in ROLE_HIERARCHY.get(role, []):
        if permission in ROLES.get(inherited, set()):
            return True
    return False


# ============================================================
# Rate Limiting (in-memory, swap for Redis in production)
# ============================================================


class RateLimiter:
    def __init__(self) -> None:
        self._windows: dict[str, list[float]] = {}
        self._limits: dict[str, int] = {
            "/admin": 200,
            "/cart": 60,
            "/checkout": 20,
            "/public": 300,
        }

    def is_allowed(self, key: str, max_requests: int = 100, window_seconds: float = 60.0) -> bool:
        now = time.time()
        if key not in self._windows:
            self._windows[key] = []
        self._windows[key] = [t for t in self._windows[key] if now - t < window_seconds]
        if len(self._windows[key]) >= max_requests:
            return False
        self._windows[key].append(now)
        return True

    def get_remaining(self, key: str, max_requests: int = 100, window_seconds: float = 60.0) -> int:
        now = time.time()
        if key not in self._windows:
            return max_requests
        active = [t for t in self._windows[key] if now - t < window_seconds]
        return max(0, max_requests - len(active))


rate_limiter = RateLimiter()


async def rate_limit_middleware(request: Request):
    client_ip = request.client.host if request.client else "unknown"
    path = request.url.path

    max_requests = 300
    for prefix, limit in rate_limiter._limits.items():
        if path.startswith(prefix):
            max_requests = limit
            break

    if not rate_limiter.is_allowed(f"{client_ip}:{path}", max_requests=max_requests):
        return JSONResponse(
            status_code=429,
            content={"detail": "Too many requests. Please try again later."},
        )
    return None


# ============================================================
# HMAC Webhooks
# ============================================================


def sign_webhook_payload(payload: str, secret: str | None = None) -> str:
    s = secret or settings.api_secret_key
    return hmac.new(s.encode(), payload.encode(), hashlib.sha256).hexdigest()


def verify_webhook_signature(payload: str, signature: str, secret: str | None = None) -> bool:
    expected = sign_webhook_payload(payload, secret)
    return hmac.compare_digest(expected, signature)


def sign_webhook_json(payload: dict[str, Any], secret: str | None = None) -> str:
    key = (secret or settings.api_secret_key).encode("utf-8")
    message = json.dumps(payload, sort_keys=True, separators=(",", ":")).encode("utf-8")
    return hmac.new(key, message, hashlib.sha256).hexdigest()


def verify_webhook_json(payload: dict[str, Any], signature: str, secret: str | None = None) -> bool:
    expected = sign_webhook_json(payload, secret)
    return hmac.compare_digest(expected, signature)


# ============================================================
# LGPD Consent / Data Rights
# ============================================================


CONSENT_CATEGORIES = {
    "essential": "Cookies essenciais para o funcionamento da loja",
    "analytics": "Cookies de análise e métricas",
    "marketing": "Cookies de marketing e publicidade",
    "functional": "Cookies funcionais (chat, preferências)",
}


ANONYMIZE_FIELDS = {"name", "email", "phone", "document", "address", "customer_name", "customer_email", "customer_phone"}


def build_user_data_export(
    user_id: str,
    orders: list[dict[str, Any]],
    consent: list[dict[str, Any]],
) -> dict[str, Any]:
    return {
        "exported_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "user_id": user_id,
        "personal_data": {
            "orders": orders,
            "consent_history": consent,
        },
        "lgpd_rights": {
            "right_of_access": "You are receiving this data per LGPD Art. 18",
            "right_of_deletion": "Contact contato@thuramcell.com.br to request deletion",
            "right_of_correction": "Contact support to correct any inaccurate data",
        },
    }


def anonymize_personal_data(data: dict[str, Any]) -> dict[str, Any]:
    anonymized = {}
    for key, value in data.items():
        if key in ANONYMIZE_FIELDS:
            if isinstance(value, str) and "@" in value:
                parts = value.split("@")
                anonymized[key] = f"anon_{hashlib.md5(parts[0].encode()).hexdigest()[:8]}@{parts[1]}"
            elif isinstance(value, str):
                anonymized[key] = f"anon_{hashlib.md5(value.encode()).hexdigest()[:8]}"
            else:
                anonymized[key] = None
        else:
            anonymized[key] = value
    return anonymized
