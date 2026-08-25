from __future__ import annotations

from uuid import uuid4

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from apps.api.src.api.v1.dependencies.auth import _require_store_access_proxy, require_auth
from apps.api.src.infrastructure.db.models import Store, Tenant, User
from apps.api.src.main import app


@pytest.fixture
async def template_store(db_session: AsyncSession) -> Store:
    tenant = Tenant(id=uuid4(), name="Template Tenant", slug=f"template-{uuid4().hex[:8]}")
    db_session.add(tenant)
    await db_session.flush()
    store = Store(
        id=uuid4(),
        tenant_id=tenant.id,
        name="Loja Mensagens",
        slug=f"template-store-{uuid4().hex[:8]}",
        is_active=True,
    )
    db_session.add(store)
    await db_session.commit()
    return store


@pytest.fixture
def template_admin_overrides(template_store: Store):
    admin = User(
        id=uuid4(),
        name="Template Admin",
        email=f"template-admin-{uuid4().hex[:8]}@example.com",
        hashed_password="not-used",
        role="admin",
        is_platform_admin=True,
        is_active=True,
    )

    async def override_require_auth() -> User:
        return admin

    async def override_store_access() -> Store:
        return template_store

    app.dependency_overrides[require_auth] = override_require_auth
    app.dependency_overrides[_require_store_access_proxy] = override_store_access
    yield
    app.dependency_overrides.clear()


async def test_message_templates_can_edit_preview_and_restore_defaults(
    template_store: Store,
    template_admin_overrides,
) -> None:
    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="https://admin.test",
    ) as client:
        list_response = await client.get(
            "/api/v1/admin/message-templates",
            headers={"X-Store-Slug": template_store.slug},
        )
        assert list_response.status_code == 200, list_response.text
        templates = list_response.json()["data"]
        assert {template["key"] for template in templates} >= {"abandoned_cart", "pix_pending"}

        patch_response = await client.patch(
            "/api/v1/admin/message-templates/pix_pending",
            headers={"X-Store-Slug": template_store.slug},
            json={"body": "Oi {{customer_name}}, Pix {{pix_code}} do pedido {{order_number}}"},
        )
        assert patch_response.status_code == 200, patch_response.text
        assert patch_response.json()["data"]["is_custom"] is True

        render_response = await client.post(
            "/api/v1/admin/message-templates/pix_pending/render",
            headers={"X-Store-Slug": template_store.slug},
            json={
                "variables": {
                    "customer_name": "Maria",
                    "pix_code": "000201PIX",
                    "order_number": "AS123",
                }
            },
        )
        assert render_response.status_code == 200, render_response.text
        rendered = render_response.json()["data"]["message"]
        assert rendered == "Oi Maria, Pix 000201PIX do pedido AS123"
        assert "undefined" not in rendered.lower()

        restore_response = await client.post(
            "/api/v1/admin/message-templates/pix_pending/restore",
            headers={"X-Store-Slug": template_store.slug},
        )
        assert restore_response.status_code == 200, restore_response.text
        assert restore_response.json()["data"]["is_custom"] is False


async def test_message_template_rejects_invalid_placeholder(
    template_store: Store,
    template_admin_overrides,
) -> None:
    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="https://admin.test",
    ) as client:
        response = await client.patch(
            "/api/v1/admin/message-templates/pix_pending",
            headers={"X-Store-Slug": template_store.slug},
            json={"body": "Olá {{unknown_variable}}"},
        )

    assert response.status_code == 422
    assert "Variável inválida" in response.json()["detail"]
