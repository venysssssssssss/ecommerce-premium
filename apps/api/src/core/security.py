from __future__ import annotations

import hashlib
import hmac
import json
import time
from collections import defaultdict
from datetime import UTC, datetime, timedelta
from typing import Any
from uuid import uuid4

from fastapi import Request
from fastapi.responses import JSONResponse
from jose import jwt

from apps.api.src.core.config import settings

# ============================================================
# JWT Auth
# ============================================================

ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 30
REFRESH_TOKEN_EXPIRE_DAYS = 7

STAFF_ROLES = frozenset({"owner", "admin", "manager", "editor", "support", "viewer"})

# Permission aliases (admin panel ↔ API)
PERMISSION_ALIASES: dict[str, str] = {
    "dashboard": "view_dashboard",
    "manage_audit": "view_audit_logs",
    "store:settings:write": "manage_settings",
}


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
        "type": "access",
    }
    if extra_claims:
        claims.update(extra_claims)
    return str(jwt.encode(claims, settings.api_secret_key, algorithm=ALGORITHM))


def create_refresh_token(subject: str, extra_claims: dict | None = None) -> str:
    now = datetime.now(UTC)
    expire = now + timedelta(days=REFRESH_TOKEN_EXPIRE_DAYS)
    claims = {
        "sub": subject,
        "iat": now,
        "exp": expire,
        "jti": uuid4().hex,
        "type": "refresh",
    }
    if extra_claims:
        claims.update(extra_claims)
    return str(jwt.encode(claims, settings.api_secret_key, algorithm=ALGORITHM))


def verify_token(token: str, expected_type: str | None = None) -> dict[str, Any]:
    claims = dict(jwt.decode(token, settings.api_secret_key, algorithms=[ALGORITHM]))
    if expected_type and claims.get("type") != expected_type:
        raise ValueError(f"Invalid token type: expected {expected_type}")
    return claims


def generate_idempotency_key() -> str:
    return f"idem_{uuid4().hex}"


def create_magic_token(email: str, ttl_seconds: int) -> str:
    """Signed, single-use magic-link token (consumed via auth_store jti)."""
    now = datetime.now(UTC)
    claims = {
        "sub": email.lower().strip(),
        "iat": now,
        "exp": now + timedelta(seconds=max(1, ttl_seconds)),
        "jti": uuid4().hex,
        "type": "magic",
    }
    return str(jwt.encode(claims, settings.api_secret_key, algorithm=ALGORITHM))


def verify_magic_token(token: str) -> dict[str, Any]:
    claims = dict(jwt.decode(token, settings.api_secret_key, algorithms=[ALGORITHM]))
    if claims.get("type") != "magic":
        raise ValueError("Invalid token type: expected magic")
    return claims


def create_email_verification_token(email: str) -> str:
    now = datetime.now(UTC)
    claims = {
        "sub": email.lower().strip(),
        "iat": now,
        "exp": now + timedelta(hours=24),
        "jti": uuid4().hex,
        "type": "email_verify",
    }
    return str(jwt.encode(claims, settings.api_secret_key, algorithm=ALGORITHM))


def verify_email_verification_token(token: str) -> str:
    claims = dict(jwt.decode(token, settings.api_secret_key, algorithms=[ALGORITHM]))
    if claims.get("type") != "email_verify":
        raise ValueError("Invalid token type: expected email_verify")
    return str(claims.get("sub", ""))



# ============================================================
# RBAC — 7 admin roles (Sprint 9)
# ============================================================

ALL_PERMISSIONS = frozenset(
    {
        "view_dashboard",
        "manage_products",
        "manage_categories",
        "manage_brands",
        "manage_orders",
        "manage_promotions",
        "manage_inventory",
        "manage_customers",
        "manage_reviews",
        "manage_settings",
        "manage_users",
        "view_audit_logs",
        "export_data",
        "manage_billing",
    }
)

ROLES: dict[str, set[str]] = {
    "owner": set(ALL_PERMISSIONS),
    "admin": set(ALL_PERMISSIONS - {"manage_billing"}),
    "manager": {
        "view_dashboard",
        "manage_products",
        "manage_categories",
        "manage_brands",
        "manage_orders",
        "manage_promotions",
        "manage_inventory",
        "manage_customers",
        "manage_reviews",
        "manage_settings",
        "view_audit_logs",
        "export_data",
    },
    "editor": {
        "view_dashboard",
        "manage_products",
        "manage_categories",
        "manage_brands",
        "manage_orders",
    },
    "support": {
        "view_dashboard",
        "manage_orders",
        "manage_customers",
    },
    "viewer": {"view_dashboard"},
    "customer": set(),
    # Legacy API roles (backward compat)
    "operator": {"manage_orders", "manage_inventory", "view_dashboard"},
    "analyst": {"view_dashboard", "manage_customers", "export_data", "view_audit_logs"},
    "marketing": {"manage_promotions", "view_dashboard"},
}

ROLE_HIERARCHY: dict[str, list[str]] = {
    "owner": ["admin", "manager", "editor", "support", "viewer", "customer"],
    "admin": ["manager", "editor", "support", "viewer", "customer"],
    "manager": ["editor", "support", "viewer", "customer"],
    "editor": ["viewer", "customer"],
    "support": ["viewer", "customer"],
    "viewer": ["customer"],
    "customer": [],
}


def normalize_permission(permission: str) -> str:
    return PERMISSION_ALIASES.get(permission, permission)


def has_permission(role: str, permission: str) -> bool:
    """Check if a role has a specific permission (including inherited roles)."""
    perm = normalize_permission(permission)
    if role not in ROLES:
        return False
    if perm in ROLES[role]:
        return True
    for inherited in ROLE_HIERARCHY.get(role, []):
        if perm in ROLES.get(inherited, set()):
            return True
    return False


def default_permissions_for_role(role: str) -> set[str]:
    """Return the static default permission set for a role (with inheritance)."""
    if role not in ROLES:
        return set()
    perms = set(ROLES[role])
    for inherited in ROLE_HIERARCHY.get(role, []):
        perms |= ROLES.get(inherited, set())
    return perms


def merge_role_overrides(
    role: str,
    overrides: list[tuple[str, bool]],
) -> set[str]:
    """Apply a sequence of (permission, granted) overrides to a role's defaults."""
    perms = default_permissions_for_role(role)
    for raw_perm, granted in overrides:
        perm = normalize_permission(raw_perm)
        if granted:
            perms.add(perm)
        else:
            perms.discard(perm)
    return perms


async def get_effective_permissions(
    db: Any,
    tenant_id: Any,
    role: str,
) -> set[str]:
    """Return permissions for a role within a tenant, applying DB overrides.

    Lookup precedence:
    1. Static default from `ROLES` (with hierarchy inheritance).
    2. Overrides in `role_permissions` table:
       - `granted=True`  → add permission
       - `granted=False` → remove permission
    """
    from sqlalchemy import select

    from apps.api.src.infrastructure.db.models import RolePermission

    rows = (
        (
            await db.execute(
                select(RolePermission).where(
                    RolePermission.tenant_id == tenant_id,
                    RolePermission.role == role,
                )
            )
        )
        .scalars()
        .all()
    )
    return merge_role_overrides(role, [(r.permission, r.granted) for r in rows])


async def effective_has_permission(
    db: Any,
    tenant_id: Any,
    role: str,
    permission: str,
) -> bool:
    """Tenant-aware permission check honoring DB overrides."""
    perm = normalize_permission(permission)
    return perm in await get_effective_permissions(db, tenant_id, role)


def is_staff_role(role: str) -> bool:
    return role in STAFF_ROLES or has_permission(role, "view_dashboard")


# ============================================================
# Rate Limiting (Redis-backed)
# ============================================================


class RateLimiterRedis:
    def __init__(self) -> None:
        self._redis: object | None = None
        self._memory: dict[str, list[float]] = defaultdict(list)
        self._limits: dict[str, tuple[int, float]] = {
            "/api/v1/auth/login": (1000, 60.0),
            "/api/v1/auth/refresh": (1000, 60.0),
            "/api/v1/auth/forgot-password": (1000, 300.0),
            "/api/v1/auth/register-admin": (1000, 3600.0),
            "/api/v1/auth/resend-verification": (1000, 60.0),
            "/api/v1/auth/register": (1000, 60.0),
            "/admin/products/export": (1000, 60.0),
            "/admin": (10000, 60.0),
            "/cart": (1000, 60.0),
            "/checkout": (1000, 60.0),
            "/public": (10000, 60.0),
        }

    async def _get_client(self) -> Any:  # type: ignore[misc]
        if self._redis is None:
            import redis.asyncio as aioredis

            self._redis = await aioredis.from_url(  # type: ignore[no-untyped-call]
                settings.redis_url, decode_responses=True
            )
        return self._redis

    async def is_allowed(
        self, key: str, max_requests: int = 100, window_seconds: float = 60.0
    ) -> bool:
        from apps.api.src.core.config import settings

        if settings.environment != "production" and not key.startswith("test:"):
            return True
        try:
            r = await self._get_client()
            now = time.time()
            window_start = now - window_seconds
            pipe = r.pipeline()
            pipe.zremrangebyscore(key, 0, window_start)
            pipe.zcard(key)
            pipe.zadd(key, {f"{now}:{uuid4().hex}": now})
            pipe.expire(key, int(window_seconds) + 1)
            _, count, _, _ = await pipe.execute()
            return bool(count < max_requests)
        except Exception:
            return self._is_allowed_memory(key, max_requests, window_seconds)

    async def get_remaining(
        self, key: str, max_requests: int = 100, window_seconds: float = 60.0
    ) -> int:
        try:
            r = await self._get_client()
            now = time.time()
            await r.zremrangebyscore(key, 0, now - window_seconds)
            count = await r.zcard(key)
            return int(max(0, max_requests - int(count)))
        except Exception:
            return self._get_remaining_memory(key, max_requests, window_seconds)

    def _cleanup_memory(self, key: str, window_seconds: float) -> list[float]:
        now = time.time()
        window_start = now - window_seconds
        values = [ts for ts in self._memory[key] if ts >= window_start]
        self._memory[key] = values
        return values

    def _is_allowed_memory(self, key: str, max_requests: int, window_seconds: float) -> bool:
        values = self._cleanup_memory(key, window_seconds)
        if len(values) >= max_requests:
            return False
        self._memory[key].append(time.time())
        return True

    def _get_remaining_memory(self, key: str, max_requests: int, window_seconds: float) -> int:
        values = self._cleanup_memory(key, window_seconds)
        return int(max(0, max_requests - len(values)))


rate_limiter = RateLimiterRedis()


async def rate_limit_middleware(request: Request):
    client_ip = request.client.host if request.client else "unknown"
    path = request.url.path

    max_requests = 300
    window_seconds = 60.0
    matched_prefix = ""
    for prefix, limit in rate_limiter._limits.items():
        if path.startswith(prefix):
            max_requests, window_seconds = limit
            matched_prefix = prefix
            break

    if not await rate_limiter.is_allowed(
        f"rl:{client_ip}:{path}", max_requests=max_requests, window_seconds=window_seconds
    ):
        # Map prefix to user-friendly PT-BR message
        if "register-admin" in matched_prefix:
            msg = "Muitas tentativas de cadastro de loja. Aguarde 1 hora."
        elif "resend-verification" in matched_prefix:
            msg = "Muitas tentativas de reenvio de e-mail. Aguarde 1 minuto."
        elif "login" in matched_prefix:
            msg = "Muitas tentativas de login. Aguarde 1 minuto."
        elif "register" in matched_prefix:
            msg = "Muitas tentativas de cadastro. Aguarde 1 minuto."
        elif "forgot-password" in matched_prefix:
            msg = "Muitas solicitações de recuperação. Aguarde 5 minutos."
        elif "export" in matched_prefix:
            msg = "Muitas exportações. Aguarde 1 minuto."
        else:
            msg = "Muitas requisições. Aguarde alguns instantes e tente novamente."

        return JSONResponse(
            status_code=429,
            content={
                "error": "rate_limited",
                "message": msg,
                "details": {"retry_after": int(window_seconds)},
            },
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


ANONYMIZE_FIELDS = {
    "name",
    "email",
    "phone",
    "document",
    "address",
    "customer_name",
    "customer_email",
    "customer_phone",
    "recipient_name",
    "recipient_phone",
    "street",
    "number",
    "complement",
    "neighborhood",
    "city",
    "state",
    "zip_code",
    "user_name",
    "user_email",
}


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
            "right_of_deletion": "Contact contato@fastshopping.com.br to request deletion",
            "right_of_correction": "Contact support to correct any inaccurate data",
        },
    }


def anonymize_personal_data(data: dict[str, Any]) -> dict[str, Any]:
    anonymized = {}
    for key, value in data.items():
        if key in ANONYMIZE_FIELDS:
            if isinstance(value, str) and "@" in value:
                parts = value.split("@")
                anonymized[key] = (
                    f"anon_{hashlib.md5(parts[0].encode()).hexdigest()[:8]}@{parts[1]}"
                )
            elif isinstance(value, str):
                anonymized[key] = f"anon_{hashlib.md5(value.encode()).hexdigest()[:8]}"
            else:
                anonymized[key] = None  # type: ignore[assignment]
        else:
            anonymized[key] = value
    return anonymized


def _get_fernet() -> Any:
    import base64

    from cryptography.fernet import Fernet
    key = hashlib.sha256(settings.api_secret_key.encode()).digest()
    return Fernet(base64.urlsafe_b64encode(key))


def encrypt_value(value: str) -> str:
    if not value:
        return ""
    try:
        f = _get_fernet()
        return str(f.encrypt(value.encode()).decode())
    except Exception:
        return value


def decrypt_value(value: str) -> str:
    if not value:
        return ""
    try:
        f = _get_fernet()
        return str(f.decrypt(value.encode()).decode())
    except Exception:
        return value

