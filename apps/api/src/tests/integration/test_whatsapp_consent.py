from __future__ import annotations

from decimal import Decimal
from uuid import uuid4

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from apps.api.src.api.v1.dependencies.auth import _require_store_access_proxy, require_auth
from apps.api.src.domain.notifications.models import NotificationChannel
from apps.api.src.domain.notifications.service import NotificationService
from apps.api.src.infrastructure.db.models import (
    Cart,
    CartItem,
    CustomerConsent,
    InventoryLevel,
    Order,
    Product,
    ProductVariant,
    StockLocation,
    Store,
    Tenant,
    User,
)
from apps.api.src.main import app


@pytest.fixture
async def consent_store(db_session: AsyncSession) -> Store:
    tenant = Tenant(id=uuid4(), name="Consent Tenant", slug=f"consent-{uuid4().hex[:8]}")
    db_session.add(tenant)
    await db_session.flush()

    store = Store(
        id=uuid4(),
        tenant_id=tenant.id,
        name="Loja Consentimento",
        slug=f"consent-store-{uuid4().hex[:8]}",
        is_active=True,
    )
    db_session.add(store)
    await db_session.commit()
    return store


async def test_registration_profile_opt_out_records_auditable_whatsapp_consent(
    db_session: AsyncSession,
    consent_store: Store,
) -> None:
    email = f"cliente-{uuid4().hex[:8]}@example.com"

    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="https://loja.test",
    ) as client:
        register_response = await client.post(
            "/api/v1/auth/register",
            headers={"X-Store-Slug": consent_store.slug, "X-Request-Id": "req-registration-1"},
            json={
                "name": "Maria Consentida",
                "email": email,
                "password": "Password@2026!",
                "phone": "11999990000",
                "whatsapp_opt_in": True,
            },
        )
        assert register_response.status_code == 200, register_response.text
        token = register_response.json()["access_token"]

        consent = (
            await db_session.execute(
                select(CustomerConsent).where(
                    CustomerConsent.store_id == consent_store.id,
                    CustomerConsent.email == email,
                    CustomerConsent.channel == "whatsapp",
                )
            )
        ).scalar_one()
        assert consent.opted_in is True
        assert consent.source == "registration"
        assert consent.request_id == "req-registration-1"
        assert consent.created_at is not None

        opt_out_response = await client.patch(
            "/api/v1/customer/whatsapp-consent",
            headers={
                "Authorization": f"Bearer {token}",
                "X-Store-Slug": consent_store.slug,
                "X-Request-Id": "req-profile-optout-1",
            },
            json={"opted_in": False},
        )
        assert opt_out_response.status_code == 200, opt_out_response.text

        await db_session.refresh(consent)
        assert consent.opted_in is False
        assert consent.source == "profile"
        assert consent.request_id == "req-profile-optout-1"

        profile_response = await client.get(
            "/api/v1/customer/profile",
            headers={"Authorization": f"Bearer {token}", "X-Store-Slug": consent_store.slug},
        )
        assert profile_response.status_code == 200, profile_response.text
        assert profile_response.json()["data"]["whatsapp_opt_in"] is False


@pytest.fixture
async def checkout_consent_seed(db_session: AsyncSession, consent_store: Store) -> Cart:
    product = Product(
        id=uuid4(),
        store_id=consent_store.id,
        name="Produto Consentimento",
        slug=f"produto-consentimento-{uuid4().hex[:8]}",
        status="published",
    )
    db_session.add(product)
    await db_session.flush()

    variant = ProductVariant(
        id=uuid4(),
        product_id=product.id,
        store_id=consent_store.id,
        sku=f"CONSENT-{uuid4().hex[:8]}",
        name="Default",
        price=Decimal("149.90"),
        is_active=True,
    )
    db_session.add(variant)
    await db_session.flush()

    location = StockLocation(
        id=uuid4(),
        store_id=consent_store.id,
        name="Loja Principal",
        code=f"CONSENT-{uuid4().hex[:8]}",
        is_active=True,
    )
    db_session.add(location)
    await db_session.flush()

    db_session.add(
        InventoryLevel(
            id=uuid4(),
            variant_id=variant.id,
            location_id=location.id,
            quantity=5,
            reserved_quantity=0,
        )
    )

    cart = Cart(
        id=uuid4(),
        store_id=consent_store.id,
        session_id=f"session-{uuid4().hex[:8]}",
        subtotal=Decimal("149.90"),
        total=Decimal("149.90"),
    )
    db_session.add(cart)
    await db_session.flush()

    db_session.add(
        CartItem(
            id=uuid4(),
            cart_id=cart.id,
            variant_id=variant.id,
            product_id=product.id,
            product_name=product.name,
            variant_name=variant.name,
            sku=variant.sku,
            quantity=1,
            unit_price=Decimal("149.90"),
            total_price=Decimal("149.90"),
            image_url="",
        )
    )
    await db_session.commit()
    return cart


async def test_checkout_start_records_guest_whatsapp_opt_in(
    db_session: AsyncSession,
    consent_store: Store,
    checkout_consent_seed: Cart,
) -> None:
    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="https://loja.test",
    ) as client:
        response = await client.post(
            f"/api/v1/checkout/{checkout_consent_seed.id}/start",
            headers={"X-Store-Slug": consent_store.slug, "X-Request-Id": "req-checkout-1"},
            json={
                "customer": {
                    "name": "Cliente Checkout",
                    "email": "checkout-optin@example.com",
                    "phone": "11988887777",
                    "whatsapp_opt_in": True,
                },
                "shipping": {"method": "store_pickup"},
            },
        )

    assert response.status_code == 200, response.text
    consent = (
        await db_session.execute(
            select(CustomerConsent).where(
                CustomerConsent.store_id == consent_store.id,
                CustomerConsent.email == "checkout-optin@example.com",
                CustomerConsent.channel == "whatsapp",
            )
        )
    ).scalar_one()
    assert consent.opted_in is True
    assert consent.source == "checkout"
    assert consent.request_id == "req-checkout-1"


async def test_admin_customer_detail_and_lgpd_export_include_whatsapp_consent(
    db_session: AsyncSession,
    consent_store: Store,
) -> None:
    customer = User(
        id=uuid4(),
        name="Cliente LGPD",
        email="cliente-lgpd@example.com",
        hashed_password="not-used",
        role="customer",
        is_admin=False,
        is_active=True,
        phone="11977776666",
    )
    db_session.add(customer)
    db_session.add(
        CustomerConsent(
            id=uuid4(),
            store_id=consent_store.id,
            user_id=customer.id,
            email=customer.email,
            phone=customer.phone,
            channel="whatsapp",
            opted_in=True,
            source="registration",
            request_id="req-lgpd-1",
            ip_address="127.0.0.1",
        )
    )
    db_session.add(
        Order(
            id=uuid4(),
            store_id=consent_store.id,
            order_number=f"LGPD-{uuid4().hex[:8]}",
            customer_id=customer.id,
            customer_name=customer.name,
            customer_email=customer.email,
            customer_phone=customer.phone,
            status="paid",
            subtotal=Decimal("99.90"),
            total=Decimal("99.90"),
            shipping_method="store_pickup",
        )
    )
    await db_session.commit()

    admin = User(
        id=uuid4(),
        name="Admin Consentimento",
        email=f"admin-consent-{uuid4().hex[:8]}@example.com",
        hashed_password="not-used",
        role="admin",
        is_platform_admin=True,
        is_active=True,
    )

    async def override_require_auth() -> User:
        return admin

    async def override_store_access() -> Store:
        return consent_store

    app.dependency_overrides[require_auth] = override_require_auth
    app.dependency_overrides[_require_store_access_proxy] = override_store_access

    try:
        async with AsyncClient(
            transport=ASGITransport(app=app),
            base_url="https://admin.test",
        ) as client:
            detail_response = await client.get(
                f"/api/v1/admin/customers/{customer.email}",
                headers={"X-Store-Slug": consent_store.slug},
            )
            assert detail_response.status_code == 200, detail_response.text
            admin_consent = detail_response.json()["data"]["whatsapp_consent"]
            assert admin_consent["channel"] == "whatsapp"
            assert admin_consent["opted_in"] is True
            assert admin_consent["source"] == "registration"
            assert admin_consent["request_id"] == "req-lgpd-1"
            assert admin_consent["created_at"]
            assert admin_consent["updated_at"]

            export_response = await client.get(
                "/api/v1/admin/lgpd/export",
                headers={"X-Store-Slug": consent_store.slug},
                params={"user_email": customer.email},
            )
            assert export_response.status_code == 200, export_response.text
            consent_history = export_response.json()["data"]["personal_data"]["consent_history"]
            assert len(consent_history) == 1
            exported_consent = consent_history[0]
            assert exported_consent["channel"] == "whatsapp"
            assert exported_consent["opted_in"] is True
            assert exported_consent["source"] == "registration"
            assert exported_consent["request_id"] == "req-lgpd-1"
            assert exported_consent["ip_address"] == "127.0.0.1"
            assert exported_consent["created_at"]
            assert exported_consent["updated_at"]
    finally:
        app.dependency_overrides.clear()


class SpyRouter:
    def __init__(self) -> None:
        self.calls: list[tuple[list[NotificationChannel], str]] = []

    async def send(
        self,
        channels: list[NotificationChannel],
        recipient: str,
        subject: str,
        body: str,
        metadata: dict[str, str],
    ) -> dict[NotificationChannel, bool]:
        self.calls.append((channels, recipient))
        return dict.fromkeys(channels, True)


async def test_notification_service_blocks_whatsapp_without_consent() -> None:
    router = SpyRouter()
    service = NotificationService(router=router)

    result = await service.send_notification(
        "order_created",
        "5511999999999",
        {"customer_name": "Maria", "order_number": "123"},
        channels=[NotificationChannel.WHATSAPP],
    )

    assert result[NotificationChannel.WHATSAPP] is False
    assert router.calls == []


async def test_notification_service_allows_whatsapp_with_consent() -> None:
    router = SpyRouter()
    service = NotificationService(router=router)

    result = await service.send_notification(
        "order_created",
        "5511999999999",
        {"customer_name": "Maria", "order_number": "123", "whatsapp_opt_in": True},
        channels=[NotificationChannel.WHATSAPP],
    )

    assert result[NotificationChannel.WHATSAPP] is True
    assert router.calls == [([NotificationChannel.WHATSAPP], "5511999999999")]
