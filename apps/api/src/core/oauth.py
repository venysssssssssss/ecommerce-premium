"""Social OAuth providers (Google, Apple) — no authlib, just httpx + jose.

Each provider exposes:
  - `authorize_url(state)`  → URL to redirect the user to.
  - `exchange(code)`        → normalized `OAuthIdentity`.

A normalized identity is `{provider, sub, email, email_verified, name}`.
Account linking decisions (verified email match) live in the auth router.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from urllib.parse import urlencode

import httpx
from jose import jwt

from apps.api.src.core.config import settings


@dataclass
class OAuthIdentity:
    provider: str
    sub: str
    email: str
    email_verified: bool
    name: str


class OAuthError(Exception):
    """Raised when a provider exchange fails or is misconfigured."""


# ──────────────────────────── Google ────────────────────────────

_GOOGLE_AUTH = "https://accounts.google.com/o/oauth2/v2/auth"
_GOOGLE_TOKEN = "https://oauth2.googleapis.com/token"
_GOOGLE_USERINFO = "https://openidconnect.googleapis.com/v1/userinfo"


def google_configured() -> bool:
    return bool(settings.google_client_id and settings.google_client_secret)


def google_authorize_url(state: str) -> str:
    params = {
        "client_id": settings.google_client_id,
        "redirect_uri": settings.google_redirect_uri,
        "response_type": "code",
        "scope": "openid email profile",
        "state": state,
        "access_type": "online",
        "prompt": "select_account",
    }
    return f"{_GOOGLE_AUTH}?{urlencode(params)}"


async def google_exchange(code: str) -> OAuthIdentity:
    async with httpx.AsyncClient(timeout=10.0) as client:
        token_res = await client.post(
            _GOOGLE_TOKEN,
            data={
                "code": code,
                "client_id": settings.google_client_id,
                "client_secret": settings.google_client_secret,
                "redirect_uri": settings.google_redirect_uri,
                "grant_type": "authorization_code",
            },
        )
        if token_res.status_code != 200:
            raise OAuthError("Falha ao trocar código com o Google")
        access_token = token_res.json().get("access_token")
        if not access_token:
            raise OAuthError("Token do Google ausente")

        info_res = await client.get(
            _GOOGLE_USERINFO, headers={"Authorization": f"Bearer {access_token}"}
        )
        if info_res.status_code != 200:
            raise OAuthError("Falha ao obter perfil do Google")
        info = info_res.json()

    return OAuthIdentity(
        provider="google",
        sub=str(info["sub"]),
        email=(info.get("email") or "").lower().strip(),
        email_verified=bool(info.get("email_verified")),
        name=info.get("name") or info.get("given_name") or "",
    )


# ──────────────────────────── Apple ─────────────────────────────

_APPLE_AUTH = "https://appleid.apple.com/auth/authorize"
_APPLE_TOKEN = "https://appleid.apple.com/auth/token"
_APPLE_JWKS = "https://appleid.apple.com/auth/keys"
_APPLE_ISS = "https://appleid.apple.com"


def apple_configured() -> bool:
    return bool(
        settings.apple_client_id
        and settings.apple_team_id
        and settings.apple_key_id
        and settings.apple_private_key
    )


def apple_authorize_url(state: str) -> str:
    params = {
        "client_id": settings.apple_client_id,
        "redirect_uri": settings.apple_redirect_uri,
        "response_type": "code",
        "scope": "name email",
        "state": state,
        "response_mode": "form_post",
    }
    return f"{_APPLE_AUTH}?{urlencode(params)}"


def _apple_client_secret() -> str:
    now = datetime.now(UTC)
    headers = {"kid": settings.apple_key_id, "alg": "ES256"}
    payload = {
        "iss": settings.apple_team_id,
        "iat": now,
        "exp": now + timedelta(minutes=10),
        "aud": _APPLE_ISS,
        "sub": settings.apple_client_id,
    }
    return str(
        jwt.encode(payload, settings.apple_private_key, algorithm="ES256", headers=headers)
    )


async def apple_exchange(code: str) -> OAuthIdentity:
    async with httpx.AsyncClient(timeout=10.0) as client:
        token_res = await client.post(
            _APPLE_TOKEN,
            data={
                "code": code,
                "client_id": settings.apple_client_id,
                "client_secret": _apple_client_secret(),
                "redirect_uri": settings.apple_redirect_uri,
                "grant_type": "authorization_code",
            },
            headers={"Content-Type": "application/x-www-form-urlencoded"},
        )
        if token_res.status_code != 200:
            raise OAuthError("Falha ao trocar código com a Apple")
        id_token = token_res.json().get("id_token")
        if not id_token:
            raise OAuthError("id_token da Apple ausente")

        jwks_res = await client.get(_APPLE_JWKS)
        jwks = jwks_res.json()

    try:
        claims = jwt.decode(
            id_token,
            jwks,
            algorithms=["RS256"],
            audience=settings.apple_client_id,
            issuer=_APPLE_ISS,
        )
    except Exception as exc:  # noqa: BLE001
        raise OAuthError("id_token da Apple inválido") from exc

    return OAuthIdentity(
        provider="apple",
        sub=str(claims["sub"]),
        email=(claims.get("email") or "").lower().strip(),
        email_verified=str(claims.get("email_verified", "true")).lower() == "true",
        name="",
    )


def provider_configured(provider: str) -> bool:
    return {"google": google_configured, "apple": apple_configured}.get(provider, lambda: False)()


def authorize_url(provider: str, state: str) -> str:
    if provider == "google":
        return google_authorize_url(state)
    if provider == "apple":
        return apple_authorize_url(state)
    raise OAuthError("Provedor não suportado")


async def exchange(provider: str, code: str) -> OAuthIdentity:
    if provider == "google":
        return await google_exchange(code)
    if provider == "apple":
        return await apple_exchange(code)
    raise OAuthError("Provedor não suportado")
