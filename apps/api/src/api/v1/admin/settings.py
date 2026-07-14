"""Store settings API — read/update store configuration."""

from __future__ import annotations

import json
from typing import Any

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from apps.api.src.api.v1.dependencies.auth import require_auth, require_permission, require_store
from apps.api.src.api.v1.dependencies.features import get_plan_features
from apps.api.src.core.database import get_db
from apps.api.src.core.security import decrypt_value, encrypt_value
from apps.api.src.infrastructure.db.models import Store

SENSITIVE_SETTING_KEYS = (
    "card_gateway_api_key",
    "stripe_webhook_secret",
    "smtp_password",
    "mercado_pago_access_token",
    "mercado_pago_webhook_secret",
)


def mask_sensitive_settings(settings_data: dict[str, Any]) -> dict[str, Any]:
    masked = dict(settings_data)
    for key in SENSITIVE_SETTING_KEYS:
        if masked.get(key):
            masked[key] = "********"
    return masked


def payment_settings_errors(settings_data: dict[str, Any]) -> list[str]:
    errors: list[str] = []
    if settings_data.get("card_gateway_enabled"):
        if not settings_data.get("card_gateway_api_key"):
            errors.append("Stripe API key is required")
        if not settings_data.get("stripe_webhook_secret"):
            errors.append("Stripe webhook secret is required")
    if settings_data.get("mercado_pago_enabled"):
        if not settings_data.get("mercado_pago_access_token"):
            errors.append("Mercado Pago access token is required")
        if not settings_data.get("mercado_pago_webhook_secret"):
            errors.append("Mercado Pago webhook secret is required")
    return errors


def _feature_enabled(value: Any) -> bool:
    if value is True:
        return True
    if isinstance(value, (int, float)):
        return value != 0
    if isinstance(value, str):
        return bool(value) and value.lower() != "false"
    return False

router = APIRouter(
    dependencies=[Depends(require_auth), Depends(require_permission("manage_settings"))]
)


class SettingsUpdate(BaseModel):
    name: str | None = None
    currency: str | None = None
    timezone: str | None = None
    # Custom storefront settings
    logo_url: str | None = None
    favicon_url: str | None = None
    contact_email: str | None = None
    contact_phone: str | None = None
    contact_address: str | None = None
    cnpj: str | None = None

    # Payment settings
    pix_key_type: str | None = None
    pix_key: str | None = None
    card_gateway_enabled: bool | None = None
    card_gateway_api_key: str | None = None
    simulation_mode: bool | None = None
    stripe_webhook_secret: str | None = None

    # Mercado Pago specific settings
    mercado_pago_enabled: bool | None = None
    mercado_pago_access_token: str | None = None
    mercado_pago_public_key: str | None = None
    mercado_pago_webhook_secret: str | None = None

    # Shipping settings
    default_shipping_cost: float | None = None
    free_shipping_min_total: float | None = None
    shipping_zones: str | None = None

    # SMTP settings
    smtp_host: str | None = None
    smtp_port: int | None = None
    smtp_user: str | None = None
    smtp_password: str | None = None
    smtp_from_email: str | None = None
    smtp_from_name: str | None = None

    # WhatsApp specific settings
    whatsapp_enabled: bool | None = None
    whatsapp_number: str | None = None

    # Marketing / Analytics integrations
    meta_pixel_id: str | None = None
    meta_pixel_enabled: bool | None = None
    ga4_measurement_id: str | None = None
    ga4_enabled: bool | None = None

    # Notification webhook settings (legacy/outbox routing)
    email_notifications: bool | None = None
    whatsapp_notifications: bool | None = None
    sms_notifications: bool | None = None
    telegram_notifications: bool | None = None
    email_webhook_url: str | None = None
    whatsapp_webhook_url: str | None = None
    sms_webhook_url: str | None = None


@router.get("")
async def get_settings(
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    try:
        settings_data = json.loads(store.settings) if store.settings else {}
    except json.JSONDecodeError:
        settings_data = {}

    settings_data = mask_sensitive_settings(settings_data)

    return {
        "data": {
            "id": str(store.id),
            "name": store.name,
            "slug": store.slug,
            "domain": store.domain,
            "currency": store.currency,
            "timezone": store.timezone,
            "is_active": store.is_active,
            "settings": settings_data,
        }
    }


@router.patch("")
async def update_settings(
    body: SettingsUpdate,
    store: Store = Depends(require_store),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    whatsapp_fields = {"whatsapp_enabled", "whatsapp_number", "whatsapp_notifications", "whatsapp_webhook_url"}
    if body.model_fields_set & whatsapp_fields:
        features = await get_plan_features(db, store.tenant_id)
        if not _feature_enabled(features.get("whatsapp")):
            raise HTTPException(
                status_code=402,
                detail={
                    "code": "UPGRADE_REQUIRED",
                    "feature": "whatsapp",
                    "message": "Recurso indisponível no plano atual. Faça upgrade.",
                },
            )

    try:
        current_settings = json.loads(store.settings) if store.settings else {}
    except json.JSONDecodeError:
        current_settings = {}

    if body.name is not None:
        store.name = body.name
    if body.currency is not None:
        store.currency = body.currency
    if body.timezone is not None:
        store.timezone = body.timezone

    # Storefront settings
    if body.logo_url is not None:
        current_settings["logo_url"] = body.logo_url
    if body.favicon_url is not None:
        current_settings["favicon_url"] = body.favicon_url
    if body.contact_email is not None:
        current_settings["contact_email"] = body.contact_email
    if body.contact_phone is not None:
        current_settings["contact_phone"] = body.contact_phone
    if body.contact_address is not None:
        current_settings["contact_address"] = body.contact_address
    if body.cnpj is not None:
        current_settings["cnpj"] = body.cnpj

    # Payment settings
    if body.pix_key_type is not None:
        current_settings["pix_key_type"] = body.pix_key_type
    if body.pix_key is not None:
        current_settings["pix_key"] = body.pix_key
    if body.card_gateway_enabled is not None:
        current_settings["card_gateway_enabled"] = body.card_gateway_enabled
    if body.simulation_mode is not None:
        current_settings["simulation_mode"] = body.simulation_mode
    if body.card_gateway_api_key is not None:
        # Avoid overwriting with mask or empty string
        if body.card_gateway_api_key != "********" and body.card_gateway_api_key.strip() != "":
            current_settings["card_gateway_api_key"] = encrypt_value(body.card_gateway_api_key)
    if body.stripe_webhook_secret is not None:
        if body.stripe_webhook_secret != "********" and body.stripe_webhook_secret.strip():
            current_settings["stripe_webhook_secret"] = encrypt_value(body.stripe_webhook_secret)

    # Mercado Pago specific settings
    if body.mercado_pago_enabled is not None:
        current_settings["mercado_pago_enabled"] = body.mercado_pago_enabled
    if body.mercado_pago_public_key is not None:
        current_settings["mercado_pago_public_key"] = body.mercado_pago_public_key
    if body.mercado_pago_access_token is not None:
        if (
            body.mercado_pago_access_token != "********"
            and body.mercado_pago_access_token.strip()
        ):
            current_settings["mercado_pago_access_token"] = encrypt_value(
                body.mercado_pago_access_token
            )
    if body.mercado_pago_webhook_secret is not None:
        if (
            body.mercado_pago_webhook_secret != "********"
            and body.mercado_pago_webhook_secret.strip()
        ):
            current_settings["mercado_pago_webhook_secret"] = encrypt_value(
                body.mercado_pago_webhook_secret
            )

    # Shipping settings
    if body.default_shipping_cost is not None:
        current_settings["default_shipping_cost"] = body.default_shipping_cost
    if body.free_shipping_min_total is not None:
        current_settings["free_shipping_min_total"] = body.free_shipping_min_total
    if body.shipping_zones is not None:
        current_settings["shipping_zones"] = body.shipping_zones

    # SMTP settings
    if body.smtp_host is not None:
        current_settings["smtp_host"] = body.smtp_host
    if body.smtp_port is not None:
        current_settings["smtp_port"] = body.smtp_port
    if body.smtp_user is not None:
        current_settings["smtp_user"] = body.smtp_user
    if body.smtp_from_email is not None:
        current_settings["smtp_from_email"] = body.smtp_from_email
    if body.smtp_from_name is not None:
        current_settings["smtp_from_name"] = body.smtp_from_name
    if body.smtp_password is not None:
        if body.smtp_password != "********" and body.smtp_password.strip() != "":
            current_settings["smtp_password"] = encrypt_value(body.smtp_password)

    # WhatsApp settings
    if body.whatsapp_enabled is not None:
        current_settings["whatsapp_enabled"] = body.whatsapp_enabled
        if "merch" not in current_settings:
            current_settings["merch"] = {}
        if "whatsapp" not in current_settings["merch"]:
            current_settings["merch"]["whatsapp"] = {}
        current_settings["merch"]["whatsapp"]["enabled"] = body.whatsapp_enabled
    if body.whatsapp_number is not None:
        current_settings["whatsapp_number"] = body.whatsapp_number
        if "merch" not in current_settings:
            current_settings["merch"] = {}
        if "whatsapp" not in current_settings["merch"]:
            current_settings["merch"]["whatsapp"] = {}
        current_settings["merch"]["whatsapp"]["number"] = body.whatsapp_number

    # Marketing integrations
    if body.meta_pixel_id is not None:
        current_settings["meta_pixel_id"] = body.meta_pixel_id
    if body.meta_pixel_enabled is not None:
        current_settings["meta_pixel_enabled"] = body.meta_pixel_enabled
    if body.ga4_measurement_id is not None:
        current_settings["ga4_measurement_id"] = body.ga4_measurement_id
    if body.ga4_enabled is not None:
        current_settings["ga4_enabled"] = body.ga4_enabled

    # Webhooks (Legacy/outbox webhook configs)
    if body.email_notifications is not None:
        current_settings["email_notifications"] = body.email_notifications
    if body.whatsapp_notifications is not None:
        current_settings["whatsapp_notifications"] = body.whatsapp_notifications
    if body.sms_notifications is not None:
        current_settings["sms_notifications"] = body.sms_notifications
    if body.telegram_notifications is not None:
        current_settings["telegram_notifications"] = body.telegram_notifications
    if body.email_webhook_url is not None:
        current_settings["email_webhook_url"] = body.email_webhook_url
    if body.whatsapp_webhook_url is not None:
        current_settings["whatsapp_webhook_url"] = body.whatsapp_webhook_url
    if body.sms_webhook_url is not None:
        current_settings["sms_webhook_url"] = body.sms_webhook_url

    payment_fields = {
        "card_gateway_enabled",
        "card_gateway_api_key",
        "stripe_webhook_secret",
        "simulation_mode",
        "mercado_pago_enabled",
        "mercado_pago_access_token",
        "mercado_pago_public_key",
        "mercado_pago_webhook_secret",
        "pix_key",
        "pix_key_type",
    }
    if body.model_fields_set & payment_fields:
        payment_errors = payment_settings_errors(current_settings)
        if payment_errors:
            raise HTTPException(status_code=422, detail={"payment_settings": payment_errors})

    store.settings = json.dumps(current_settings)
    await db.commit()

    response_settings = mask_sensitive_settings(current_settings)

    return {
        "data": {
            "id": str(store.id),
            "name": store.name,
            "slug": store.slug,
            "domain": store.domain,
            "currency": store.currency,
            "timezone": store.timezone,
            "is_active": store.is_active,
            "settings": response_settings,
        }
    }


@router.get("/payment/test")
async def test_payment_connection(
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    try:
        s_data = json.loads(store.settings) if store.settings else {}
    except json.JSONDecodeError:
        s_data = {}

    api_key_enc = s_data.get("card_gateway_api_key", "")
    api_key = decrypt_value(api_key_enc) if api_key_enc else ""
    if not api_key:
        raise HTTPException(status_code=400, detail="Chave de API do gateway não configurada.")

    # Simple call to Stripe to test key
    import httpx
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            resp = await client.get(
                "https://api.stripe.com/v1/balance",
                headers={"Authorization": f"Bearer {api_key}"}
            )
        if resp.status_code == 200:
            return {"data": {"ok": True, "message": "Conexão com Stripe estabelecida!"}}
        else:
            err_msg = resp.json().get("error", {}).get("message", "Erro desconhecido")
            raise HTTPException(status_code=400, detail=f"Erro Stripe: {err_msg}")
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Erro de conexão: {str(exc)}") from exc


@router.get("/mercadopago/test")
async def test_mercadopago_connection(
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    try:
        s_data = json.loads(store.settings) if store.settings else {}
    except json.JSONDecodeError:
        s_data = {}

    token_enc = s_data.get("mercado_pago_access_token", "")
    token = decrypt_value(token_enc) if token_enc else ""
    if not token:
        raise HTTPException(status_code=400, detail="Token do Mercado Pago não configurado.")

    import httpx
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            resp = await client.get(
                "https://api.mercadopago.com/v1/payment_methods",
                headers={"Authorization": f"Bearer {token}"}
            )
        if resp.status_code == 200:
            return {"data": {"ok": True, "message": "Conexão com Mercado Pago estabelecida!"}}
        else:
            err_msg = resp.json().get("message", "Erro desconhecido")
            raise HTTPException(status_code=400, detail=f"Erro Mercado Pago: {err_msg}")
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Erro de conexão: {str(exc)}") from exc


@router.get("/email/test")
async def test_email_connection(
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    try:
        s_data = json.loads(store.settings) if store.settings else {}
    except json.JSONDecodeError:
        s_data = {}

    host = s_data.get("smtp_host", "")
    port = int(s_data.get("smtp_port", 587))
    user = s_data.get("smtp_user", "")
    pass_enc = s_data.get("smtp_password", "")
    password = decrypt_value(pass_enc) if pass_enc else ""

    if not host:
        raise HTTPException(status_code=400, detail="Servidor SMTP não configurado.")

    import aiosmtplib
    try:
        smtp = aiosmtplib.SMTP(hostname=host, port=port, use_tls=(port == 465))
        await smtp.connect()
        if user and password:
            await smtp.login(user, password)
        await smtp.quit()
        return {"data": {"ok": True, "message": "Conexão SMTP estabelecida com sucesso!"}}
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Erro SMTP: {str(exc)}") from exc


# ============================================================
# Custom domain verification (CNAME/TXT)
# ============================================================

_VERIFY_PREFIX = "_fastshopping-verify"
_CNAME_TARGET = "stores.fastshopping.com.br"


class DomainSet(BaseModel):
    domain: str


def _normalize_domain(raw: str) -> str:
    domain = raw.strip().lower()
    for p in ("https://", "http://"):
        domain = domain.removeprefix(p)
    return domain.rstrip("/")


def _domain_status(store: Store) -> dict[str, Any]:
    return {
        "domain": store.domain or "",
        "verified": store.domain_verified,
        "txt_record": {
            "name": f"{_VERIFY_PREFIX}.{store.domain}" if store.domain else "",
            "value": store.domain_verify_token or "",
        },
        "cname_record": {
            "name": store.domain or "",
            "value": _CNAME_TARGET,
        },
    }


@router.get("/domain")
async def get_domain(
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    return {"data": _domain_status(store)}


@router.post("/domain")
async def set_domain(
    body: DomainSet,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    import secrets

    store.domain = _normalize_domain(body.domain)
    store.domain_verified = False
    if not store.domain_verify_token:
        store.domain_verify_token = secrets.token_hex(16)
    await db.commit()
    return {"data": _domain_status(store)}


@router.post("/domain/verify")
async def verify_domain(
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    """Resolve the TXT record and confirm it carries our verification token."""
    if not store.domain:
        raise HTTPException(status_code=400, detail="Nenhum domínio configurado.")
    if not store.domain_verify_token:
        raise HTTPException(status_code=400, detail="Token de verificação ausente.")

    record_name = f"{_VERIFY_PREFIX}.{store.domain}"
    found = False
    error = ""
    try:
        import dns.resolver

        answers = dns.resolver.resolve(record_name, "TXT")
        for rdata in answers:
            txt = b"".join(getattr(rdata, "strings", [])).decode() or str(rdata).strip('"')
            if store.domain_verify_token in txt:
                found = True
                break
    except Exception as exc:
        error = str(exc)

    store.domain_verified = found
    await db.commit()
    return {"data": {"verified": found, "record": record_name, "error": error}}
