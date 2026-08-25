"""Sprint 02 §3 gate: a product is searchable within seconds of being indexed.

Live test against the dev Meilisearch instance. It seeds a published product,
runs the real indexer (the same call wired into product CRUD), then polls
Meilisearch until the document is searchable — exactly the "created in admin →
findable in /public/search" guarantee. Skipped when Meili is unreachable.
"""

from __future__ import annotations

import asyncio
import os
import time
from decimal import Decimal
from uuid import uuid4

import pytest
from sqlalchemy.ext.asyncio import AsyncSession

from apps.api.src.core.config import settings
from apps.api.src.infrastructure.db.models import (
    Product,
    ProductVariant,
    Store,
    Tenant,
)
from apps.api.src.infrastructure.search import (
    INDEX_NAME,
    MeiliProductIndex,
    index_product,
    remove_product,
)

# settings.meili_host points at the in-cluster hostname (meilisearch:7700); the
# host-side test process reaches the same instance via the published port.
MEILI_TEST_HOST = os.environ.get("MEILI_TEST_HOST", "http://localhost:7700")


def _meili_client():
    try:
        from meilisearch import Client

        client = Client(MEILI_TEST_HOST, settings.meili_master_key)
        client.health()
        return client
    except Exception:
        return None


async def _seed_published_product(db_session: AsyncSession, token: str) -> tuple[Store, Product]:
    tenant = Tenant(id=uuid4(), name="Search Tenant", slug=f"search-{uuid4().hex[:8]}")
    db_session.add(tenant)
    await db_session.flush()

    store = Store(
        id=uuid4(),
        tenant_id=tenant.id,
        name="Search Store",
        slug=f"search-store-{uuid4().hex[:8]}",
        is_active=True,
    )
    db_session.add(store)
    await db_session.flush()

    product = Product(
        id=uuid4(),
        store_id=store.id,
        name=f"Smartphone {token} Edition",
        slug=f"produto-{token}",
        short_description=f"Busca {token}",
        status="published",
    )
    db_session.add(product)
    await db_session.flush()

    db_session.add(
        ProductVariant(
            id=uuid4(),
            product_id=product.id,
            store_id=store.id,
            sku=f"SR-{token}",
            name="Default",
            price=Decimal("199.90"),
            is_active=True,
        )
    )
    await db_session.commit()
    return store, product


@pytest.mark.asyncio
async def test_created_product_is_searchable(db_session: AsyncSession) -> None:
    client = _meili_client()
    if client is None:
        pytest.skip("Meilisearch not reachable; realtime search gate skipped")

    token = uuid4().hex[:10]
    store, product = await _seed_published_product(db_session, token)
    test_index = MeiliProductIndex(MEILI_TEST_HOST, settings.meili_master_key)
    test_index.configure()

    try:
        # Same indexing call wired into the admin product CRUD hooks, pointed at
        # the host-reachable Meili endpoint.
        await index_product(db_session, product.id, index=test_index)

        index = client.index(INDEX_NAME)
        store_filter = f'status = published AND store_id = "{store.id}"'
        deadline = time.monotonic() + 8.0
        hits: list = []
        while time.monotonic() < deadline:
            result = index.search(token, {"filter": store_filter})
            hits = result.get("hits", [])
            if hits:
                break
            await asyncio.sleep(0.3)

        assert hits, f"Product {token} not searchable within deadline"
        assert hits[0]["id"] == str(product.id)
        assert hits[0]["store_id"] == str(store.id)
        assert hits[0]["min_price"] == pytest.approx(199.90)
    finally:
        await remove_product(product.id, index=test_index)
