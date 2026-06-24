from __future__ import annotations

import json
from datetime import UTC, datetime, timedelta
from uuid import uuid4

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import select

from apps.api.src.core.config import settings
from apps.api.src.domain.plans import ensure_default_plans
from apps.api.src.infrastructure.db.models import Entitlement, Plan, Store, Subscription, Tenant
from apps.api.src.main import app


@pytest.fixture(autouse=True)
def mock_stripe_webhook_signature(monkeypatch):
    """Bypasses Stripe webhook signature construct_event."""
    try:
        import stripe
        monkeypatch.setattr(
            stripe.Webhook,
            "construct_event",
            lambda payload, sig, secret: json.loads(payload),
        )
    except ImportError:
        pass

    # Always mock fallback verification function just in case
    import apps.api.src.infrastructure.payments.stripe_checkout as stripe_checkout
    monkeypatch.setattr(stripe_checkout, "verify_stripe_webhook", lambda payload, sig: True)


@pytest.mark.asyncio
async def test_stripe_webhook_flow(db_session, monkeypatch) -> None:
    # 1. Seed plans and create a tenant + store
    await ensure_default_plans(db_session)
    await db_session.commit()

    tenant_id = uuid4()
    tenant = Tenant(
        id=tenant_id,
        name="Webhook Tenant",
        slug="webhook-tenant",
    )
    db_session.add(tenant)

    store = Store(
        id=uuid4(),
        tenant_id=tenant_id,
        name="Webhook Store",
        slug="webhook-store",
        is_active=True,
    )
    db_session.add(store)
    await db_session.commit()

    # 2. Mock a checkout.session.completed event to activate subscription
    stripe_sub_id = "sub_mock123"
    checkout_payload = {
        # Unique per run: idempotency is persisted in Redis (48h TTL), so a static
        # id makes the test fail on re-run with {"status": "duplicate"}.
        "id": f"evt_checkout_completed_{uuid4().hex}",
        "type": "checkout.session.completed",
        "data": {
            "object": {
                "id": "cs_test_123",
                "subscription": stripe_sub_id,
                "client_reference_id": "",
                "metadata": {
                    "tenant_id": str(tenant_id),
                    "plan_slug": "starter",
                },
            }
        },
    }

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        # Webhook should bypass CSRF and succeed
        response = await client.post(
            "/api/v1/webhooks/stripe",
            json=checkout_payload,
            headers={"stripe-signature": "mock-sig"},
        )
        assert response.status_code == 200, response.text
        assert response.json() == {"status": "ok"}

        # Verify subscription was activated
        result = await db_session.execute(
            select(Subscription).where(Subscription.tenant_id == tenant_id)
        )
        sub = result.scalar_one_or_none()
        assert sub is not None
        assert sub.status == "active"
        assert sub.stripe_subscription_id == stripe_sub_id

        # Verify starter entitlements were created
        result_ents = await db_session.execute(
            select(Entitlement).where(Entitlement.subscription_id == sub.id)
        )
        ents = result_ents.scalars().all()
        assert len(ents) > 0
        starter_limits = {ent.feature_key: ent.max_value for ent in ents}
        assert starter_limits.get("max_products") == 300
        assert starter_limits.get("max_stores") == 1

        # 3. Test Idempotency: replay the checkout.session.completed event
        response_dup = await client.post(
            "/api/v1/webhooks/stripe",
            json=checkout_payload,
            headers={"stripe-signature": "mock-sig"},
        )
        assert response_dup.status_code == 200
        assert response_dup.json()["status"] == "duplicate"

        # 4. Test customer.subscription.updated to upgrade to growth
        # We need a price ID that maps to growth
        # Let's override settings.stripe_price_pro to "price_pro_123"
        monkeypatch.setattr(settings, "stripe_price_pro", "price_pro_123")

        update_payload = {
            "id": f"evt_sub_updated_{uuid4().hex}",
            "type": "customer.subscription.updated",
            "data": {
                "object": {
                    "id": stripe_sub_id,
                    "status": "active",
                    "items": {
                        "data": [
                            {
                                "price": {
                                    "id": "price_pro_123",
                                }
                            }
                        ]
                    },
                }
            },
        }

        response = await client.post(
            "/api/v1/webhooks/stripe",
            json=update_payload,
            headers={"stripe-signature": "mock-sig"},
        )
        assert response.status_code == 200

        # Refresh subscription and verify plan upgrade
        await db_session.refresh(sub)
        plan_result = await db_session.execute(select(Plan).where(Plan.id == sub.plan_id))
        plan = plan_result.scalar_one()
        assert plan.slug == "growth"

        # Verify entitlements were updated to growth limits
        sub_id = sub.id
        db_session.expire_all()
        result_ents_updated = await db_session.execute(
            select(Entitlement).where(Entitlement.subscription_id == sub_id)
        )
        ents_updated = result_ents_updated.scalars().all()
        growth_limits = {ent.feature_key: ent.max_value for ent in ents_updated}
        assert growth_limits.get("max_products") == 3000
        assert growth_limits.get("max_stores") == 3

        # 5. Test invoice.paid to renew the subscription and set ends_at
        future_timestamp = int((datetime.now(UTC) + timedelta(days=30)).timestamp())
        invoice_paid_payload = {
            "id": f"evt_invoice_paid_{uuid4().hex}",
            "type": "invoice.paid",
            "data": {
                "object": {
                    "subscription": stripe_sub_id,
                    "lines": {
                        "data": [
                            {
                                "period": {
                                    "end": future_timestamp,
                                }
                            }
                        ]
                    },
                }
            },
        }

        response = await client.post(
            "/api/v1/webhooks/stripe",
            json=invoice_paid_payload,
            headers={"stripe-signature": "mock-sig"},
        )
        assert response.status_code == 200

        await db_session.refresh(sub)
        assert sub.status == "active"
        assert sub.ends_at is not None
        # Verify ends_at matches future_timestamp within 1 second
        assert abs(sub.ends_at.timestamp() - future_timestamp) < 1

        # 6. Test invoice.payment_failed to set status to past_due
        invoice_failed_payload = {
            "id": f"evt_invoice_failed_{uuid4().hex}",
            "type": "invoice.payment_failed",
            "data": {
                "object": {
                    "subscription": stripe_sub_id,
                }
            },
        }

        response = await client.post(
            "/api/v1/webhooks/stripe",
            json=invoice_failed_payload,
            headers={"stripe-signature": "mock-sig"},
        )
        assert response.status_code == 200

        await db_session.refresh(sub)
        assert sub.status == "past_due"

        # 7. Test customer.subscription.deleted to cancel subscription
        sub_deleted_payload = {
            "id": f"evt_sub_deleted_{uuid4().hex}",
            "type": "customer.subscription.deleted",
            "data": {
                "object": {
                    "id": stripe_sub_id,
                }
            },
        }

        response = await client.post(
            "/api/v1/webhooks/stripe",
            json=sub_deleted_payload,
            headers={"stripe-signature": "mock-sig"},
        )
        assert response.status_code == 200

        await db_session.refresh(sub)
        assert sub.status == "canceled"
