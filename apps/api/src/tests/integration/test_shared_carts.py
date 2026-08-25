from __future__ import annotations

import json
from datetime import UTC, datetime, timedelta
from decimal import Decimal
from uuid import uuid4

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from apps.api.src.infrastructure.db.models import (
    Cart,
    CartItem,
    CartShareToken,
    Product,
    ProductVariant,
    Store,
    Tenant,
)
from apps.api.src.main import app


def _whatsapp_settings(number: str = "+55 (11) 99999-9999") -> str:
    return json.dumps(
        {
            "theme": {
                "template": "hangar",
                "tokens": {
                    "paper": "#0F0F11",
                    "paper_2": "#17171A",
                    "card": "#202024",
                    "ink": "#E8E5DE",
                    "ink_2": "#B8B2A8",
                    "mute": "#7C7468",
                    "accent": "#C56A3A",
                    "accent_soft": "#F2D7C7",
                    "accent_ink": "#0F0F11",
                    "alert": "#F59E0B",
                    "radius": 18,
                    "paper_chroma": 0.04,
                },
                "fonts": {
                    "display": "Space Grotesk",
                    "body": "Space Grotesk",
                    "mono": "IBM Plex Mono",
                },
                "wordmark": "S11 Store",
                "voice": "comercial",
            },
            "merch": {
                "featured_categories": [],
                "proof_module": "battery",
                "urgency_rule": "stock",
                "payment_priority": ["pix", "card", "boleto"],
                "whatsapp": {"enabled": True, "number": number},
            },
        }
    )


@pytest.fixture
async def shared_cart_store(db_session: AsyncSession) -> tuple[Store, Cart]:
    tenant = Tenant(id=uuid4(), name="Shared Cart Tenant", slug=f"shared-tenant-{uuid4().hex[:8]}")
    db_session.add(tenant)
    await db_session.flush()

    store = Store(
        id=uuid4(),
        tenant_id=tenant.id,
        name="S11 Store",
        slug=f"shared-store-{uuid4().hex[:8]}",
        settings=_whatsapp_settings(),
        is_active=True,
    )
    db_session.add(store)
    await db_session.flush()

    product = Product(
        id=uuid4(),
        store_id=store.id,
        name="Tênis WhatsApp",
        slug=f"tenis-whatsapp-{uuid4().hex[:8]}",
        status="published",
    )
    db_session.add(product)
    await db_session.flush()

    variant = ProductVariant(
        id=uuid4(),
        product_id=product.id,
        store_id=store.id,
        sku=f"SHARE-{uuid4().hex[:8]}",
        name="Único",
        price=Decimal("129.90"),
        is_active=True,
    )
    db_session.add(variant)
    await db_session.flush()

    cart = Cart(
        id=uuid4(),
        session_id=f"session_{uuid4().hex[:12]}",
        store_id=store.id,
        subtotal=Decimal("259.80"),
        total=Decimal("259.80"),
    )
    db_session.add(cart)
    await db_session.flush()

    item = CartItem(
        id=uuid4(),
        cart_id=cart.id,
        variant_id=variant.id,
        product_id=product.id,
        product_name=product.name,
        variant_name=variant.name,
        sku=variant.sku,
        quantity=2,
        unit_price=Decimal("129.90"),
        total_price=Decimal("259.80"),
        image_url="",
    )
    db_session.add(item)
    await db_session.commit()
    return store, cart


async def test_share_cart_creates_store_scoped_expiring_token_and_whatsapp_url(
    shared_cart_store: tuple[Store, Cart],
) -> None:
    store, cart = shared_cart_store

    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="https://loja.test",
    ) as client:
        response = await client.post(
            f"/api/v1/public/carts/{cart.id}/share",
            headers={"X-Store-Slug": store.slug, "Origin": "https://storefront.test"},
        )

        assert response.status_code == 200, response.text
        payload = response.json()["data"]

        assert payload["cart"]["id"] == str(cart.id)
        assert payload["cart"]["items"][0]["product_name"] == "Tênis WhatsApp"
        assert payload["source"] == "whatsapp"
        assert payload["share_url"].startswith("https://storefront.test/carrinho/compartilhado/")
        assert payload["checkout_url"] == f"https://storefront.test/checkout/{cart.id}?source=whatsapp"
        assert payload["whatsapp_url"].startswith("https://wa.me/5511999999999?text=")
        assert "Ol%C3%A1%21" in payload["whatsapp_url"]
        assert payload["expires_at"]

        token = payload["token"]
        reopened = await client.get(
            f"/api/v1/public/shared-carts/{token}",
            headers={"X-Store-Slug": store.slug},
        )

    assert reopened.status_code == 200, reopened.text
    assert reopened.json()["data"]["cart"]["items"][0]["quantity"] == 2


async def test_shared_cart_token_does_not_cross_store_scope(
    db_session: AsyncSession,
    shared_cart_store: tuple[Store, Cart],
) -> None:
    _store, cart = shared_cart_store
    other_tenant = Tenant(id=uuid4(), name="Other Tenant", slug=f"other-tenant-{uuid4().hex[:8]}")
    db_session.add(other_tenant)
    await db_session.flush()
    other_store = Store(
        id=uuid4(),
        tenant_id=other_tenant.id,
        name="Other Store",
        slug=f"other-store-{uuid4().hex[:8]}",
        settings=_whatsapp_settings("+55 21 98888-7777"),
        is_active=True,
    )
    db_session.add(other_store)
    db_session.add(
        CartShareToken(
            id=uuid4(),
            token="cross-store-token",
            cart_id=cart.id,
            store_id=_store.id,
            source="whatsapp",
            expires_at=datetime.now(UTC) + timedelta(hours=24),
        )
    )
    await db_session.commit()

    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="https://loja.test",
    ) as client:
        response = await client.get(
            "/api/v1/public/shared-carts/cross-store-token",
            headers={"X-Store-Slug": other_store.slug},
        )

    assert response.status_code == 404


async def test_shared_cart_expired_token_returns_410(
    db_session: AsyncSession,
    shared_cart_store: tuple[Store, Cart],
) -> None:
    store, cart = shared_cart_store
    db_session.add(
        CartShareToken(
            id=uuid4(),
            token="expired-token",
            cart_id=cart.id,
            store_id=store.id,
            source="whatsapp",
            expires_at=datetime.now(UTC) - timedelta(minutes=1),
        )
    )
    await db_session.commit()

    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="https://loja.test",
    ) as client:
        response = await client.get(
            "/api/v1/public/shared-carts/expired-token",
            headers={"X-Store-Slug": store.slug},
        )

    assert response.status_code == 410
    assert response.json()["detail"] == "Link de carrinho expirado"
