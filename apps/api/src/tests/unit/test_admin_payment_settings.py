from __future__ import annotations

from apps.api.src.api.v1.admin.settings import (
    SettingsUpdate,
    mask_sensitive_settings,
    payment_settings_errors,
)


def test_mask_sensitive_settings_hides_all_payment_secrets_without_mutation() -> None:
    original = {
        "card_gateway_api_key": "encrypted-stripe",
        "stripe_webhook_secret": "encrypted-whsec",
        "mercado_pago_access_token": "encrypted-mp",
        "mercado_pago_webhook_secret": "encrypted-mp-secret",
        "pix_key": "public-pix-key",
    }

    masked = mask_sensitive_settings(original)

    assert masked["card_gateway_api_key"] == "********"
    assert masked["stripe_webhook_secret"] == "********"
    assert masked["mercado_pago_access_token"] == "********"
    assert masked["mercado_pago_webhook_secret"] == "********"
    assert masked["pix_key"] == "public-pix-key"
    assert original["stripe_webhook_secret"] == "encrypted-whsec"


def test_settings_update_accepts_store_webhook_secrets() -> None:
    update = SettingsUpdate(
        stripe_webhook_secret="whsec_test",
        mercado_pago_webhook_secret="mp_secret_test",
    )

    assert update.stripe_webhook_secret == "whsec_test"
    assert update.mercado_pago_webhook_secret == "mp_secret_test"


def test_enabled_gateways_require_api_and_webhook_secrets() -> None:
    errors = payment_settings_errors(
        {
            "card_gateway_enabled": True,
            "card_gateway_api_key": "encrypted-key",
            "mercado_pago_enabled": True,
            "mercado_pago_webhook_secret": "encrypted-secret",
        }
    )

    assert errors == [
        "Stripe webhook secret is required",
        "Mercado Pago access token is required",
    ]
