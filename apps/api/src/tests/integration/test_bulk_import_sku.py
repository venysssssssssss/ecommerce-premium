"""Sprint 04: bulk product import must reject duplicate SKUs (DB + in-file)."""

from __future__ import annotations

import io
from uuid import uuid4

import pytest
from fastapi import UploadFile
from sqlalchemy import select

from apps.api.src.api.v1.admin.bulk import import_products
from apps.api.src.infrastructure.db.models import Product, ProductVariant, Store


@pytest.mark.asyncio
async def test_import_detects_sku_conflicts(db_session, test_store):
    store = (await db_session.execute(select(Store).where(Store.slug == test_store))).scalar_one()

    # Existing catalog SKU that the import must not duplicate.
    p = Product(id=uuid4(), store_id=store.id, name="Existing", slug="existing-sku", status="draft")
    db_session.add(p)
    db_session.add(
        ProductVariant(
            id=uuid4(),
            product_id=p.id,
            store_id=store.id,
            sku="EXISTING-1",
            name="Existing",
            price=10,
        )
    )
    await db_session.commit()

    csv_text = (
        "name,slug,sku,price\n"
        "New A,new-a,EXISTING-1,5\n"  # conflicts with DB -> rejected
        "New B,new-b,DUP-1,5\n"  # first occurrence -> created
        "New C,new-c,DUP-1,5\n"  # in-file duplicate -> rejected
        "New D,new-d,FRESH-1,5\n"  # unique -> created
    )
    upload = UploadFile(filename="import.csv", file=io.BytesIO(csv_text.encode()))

    result = await import_products(file=upload, db=db_session, store=store)
    data = result["data"]

    assert data["created"] == 2, data
    assert any("EXISTING-1" in e for e in data["errors"]), data
    assert any("DUP-1" in e and "duplicado" in e for e in data["errors"]), data
