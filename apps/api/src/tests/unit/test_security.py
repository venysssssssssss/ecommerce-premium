from __future__ import annotations

import hashlib
import hmac

import pytest

from apps.api.src.core.security import (
    ROLES,
    anonymize_personal_data,
    has_permission,
    rate_limiter,
    sign_webhook_payload,
    verify_webhook_signature,
)
from apps.api.src.core.config import settings


class TestRBAC:
    def test_admin_has_all_permissions(self):
        for perm in ROLES["admin"]:
            assert has_permission("admin", perm) is True

    def test_admin_has_dashboard_permission(self):
        assert has_permission("admin", "view_dashboard") is True

    def test_customer_has_no_permissions(self):
        for perm in ROLES["admin"]:
            assert has_permission("customer", perm) is False

    def test_operator_has_manage_orders(self):
        assert has_permission("operator", "manage_orders") is True

    def test_operator_no_manage_users(self):
        assert has_permission("operator", "manage_users") is False

    def test_unknown_role_returns_false(self):
        assert has_permission("hacker", "manage_users") is False


class TestRateLimiter:
    def test_allows_within_limit(self):
        key = "test:key"
        for _ in range(5):
            assert rate_limiter.is_allowed(key, max_requests=10) is True

    def test_blocks_when_over_limit(self):
        key = "test:blocked"
        for _ in range(3):
            assert rate_limiter.is_allowed(key, max_requests=3) is True
        assert rate_limiter.is_allowed(key, max_requests=3) is False

    def test_remaining_decreases(self):
        key = "test:remaining"
        assert rate_limiter.get_remaining(key, max_requests=10) == 10
        rate_limiter.is_allowed(key, max_requests=10)
        assert rate_limiter.get_remaining(key, max_requests=10) == 9


class TestWebhooks:
    def test_hmac_sign_verify(self):
        payload = '{"event":"order.created"}'
        sig = sign_webhook_payload(payload)
        assert verify_webhook_signature(payload, sig) is True

    def test_tampered_payload_fails(self):
        payload = '{"event":"order.created"}'
        sig = sign_webhook_payload(payload)
        assert verify_webhook_signature('{"event":"order.deleted"}', sig) is False

    def test_wrong_secret_fails(self):
        payload = '{"event":"order.created"}'
        sig = sign_webhook_payload(payload, "correct-secret")
        assert verify_webhook_signature(payload, sig, "wrong-secret") is False


class TestAnonymization:
    def test_email_anonymization(self):
        data = {"email": "joao@example.com"}
        result = anonymize_personal_data(data)
        assert result["email"] != "joao@example.com"
        assert "anon_" in result["email"]
        assert "@example.com" in result["email"]

    def test_name_anonymization(self):
        data = {"name": "João Silva", "city": "São Paulo"}
        result = anonymize_personal_data(data)
        assert result["name"] != "João Silva"
        assert result["city"] == "São Paulo"  # Not anonymized

    def test_non_personal_data_untouched(self):
        data = {"order_total": 100, "status": "delivered"}
        result = anonymize_personal_data(data)
        assert result["order_total"] == 100
        assert result["status"] == "delivered"
