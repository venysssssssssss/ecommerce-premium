"""Bulk import/export endpoints for products — Epic 8 optimized."""

from __future__ import annotations

import csv
import io
from typing import Any
from uuid import uuid4

from fastapi import APIRouter, Depends, File, UploadFile
from fastapi.responses import StreamingResponse
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from apps.api.src.api.v1.dependencies.auth import require_auth, require_permission, require_store
from apps.api.src.api.v1.dependencies.features import require_feature
from apps.api.src.core.database import get_db
from apps.api.src.core.error_messages import error_response
from apps.api.src.infrastructure.db.models import Product, ProductVariant, Store

router = APIRouter(
    dependencies=[Depends(require_auth), Depends(require_permission("manage_products"))]
)

# Batch size for bulk inserts (balance between memory and DB round-trips)
_IMPORT_BATCH_SIZE = 100


@router.get("/products/export")
async def export_products(
    _: None = Depends(require_feature("export")),
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> StreamingResponse:
    """Export store products as CSV."""
    rows = (
        (
            await db.execute(
                select(Product)
                .options(selectinload(Product.variants))
                .where(Product.store_id == store.id)
                .order_by(Product.name)
            )
        )
        .scalars()
        .all()
    )

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["name", "slug", "status", "category", "brand", "price", "stock", "sku"])
    for p in rows:
        for v in p.variants:
            writer.writerow(
                [
                    p.name,
                    p.slug,
                    p.status,
                    p.category.name if p.category else "",
                    p.brand.name if p.brand else "",
                    str(v.price),
                    str(0),  # stock from inventory query
                    v.sku,
                ]
            )

    output.seek(0)
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename=products-{store.slug}.csv"},
    )


@router.post("/products/import")
async def import_products(
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    """Import products from CSV file with batch INSERT optimization."""
    if not file.filename or not file.filename.endswith(".csv"):
        raise error_response("validation.invalid_csv", 422)

    content = await file.read()
    try:
        text = content.decode("utf-8")
    except UnicodeDecodeError:
        raise error_response("validation.invalid_encoding", 422) from None

    reader = csv.DictReader(io.StringIO(text))
    rows = list(reader)
    total_rows = len(rows)
    created = 0
    errors: list[str] = []

    # Pre-fetch existing slugs and SKUs in batched queries to avoid N+1.
    new_slugs: set[str] = set()
    row_slugs: list[str] = []
    row_skus: list[str] = []
    new_skus: set[str] = set()
    for row in rows:
        name = row.get("name", "").strip()
        slug = row.get("slug", "").strip() or name.lower().replace(" ", "-")
        sku = row.get("sku", "").strip() or slug.upper()
        row_slugs.append(slug)
        row_skus.append(sku)
        new_slugs.add(slug)
        new_skus.add(sku)

    existing_slugs: set[str] = set()
    if new_slugs:
        existing_result = await db.execute(
            select(Product.slug).where(
                Product.slug.in_(list(new_slugs)), Product.store_id == store.id
            )
        )
        existing_slugs = {r[0] for r in existing_result.all()}

    existing_skus: set[str] = set()
    if new_skus:
        sku_result = await db.execute(
            select(ProductVariant.sku)
            .join(Product)
            .where(ProductVariant.sku.in_(list(new_skus)), Product.store_id == store.id)
        )
        existing_skus = {r[0] for r in sku_result.all()}

    # Track SKUs seen within this file to flag in-batch duplicates.
    seen_skus: set[str] = set()

    # Batch add products and variants (commit every BATCH_SIZE rows)
    pending_products: list[Product] = []
    pending_variants: list[ProductVariant] = []

    for i, row in enumerate(rows):
        name = row.get("name", "").strip()
        if not name:
            errors.append(f"Linha {i + 1}: nome obrigatorio")
            continue

        slug = row_slugs[i]

        if slug in existing_slugs:
            errors.append(f"Linha {i + 1}: slug '{slug}' ja existe")
            continue

        sku = row_skus[i]
        if sku in existing_skus:
            errors.append(f"Linha {i + 1}: SKU '{sku}' ja existe no catalogo")
            continue
        if sku in seen_skus:
            errors.append(f"Linha {i + 1}: SKU '{sku}' duplicado no arquivo")
            continue
        seen_skus.add(sku)

        price_str = row.get("price", "0")
        try:
            price = float(price_str)
        except ValueError:
            price = 0

        product_id = uuid4()
        product = Product(
            id=product_id,
            store_id=store.id,
            name=name,
            slug=slug,
            status="draft",
            short_description=row.get("description", ""),
        )
        pending_products.append(product)

        variant = ProductVariant(
            id=uuid4(),
            product_id=product_id,
            sku=sku,
            name=name,
            price=price,
        )
        pending_variants.append(variant)

        # Batch commit when batch size reached
        if len(pending_products) >= _IMPORT_BATCH_SIZE:
            db.add_all(pending_products)
            db.add_all(pending_variants)
            await db.flush()
            created += len(pending_products)
            pending_products = []
            pending_variants = []

    # Commit remaining items
    if pending_products:
        db.add_all(pending_products)
        db.add_all(pending_variants)
        await db.flush()
        created += len(pending_products)

    await db.commit()

    return {
        "data": {
            "created": created,
            "total_rows": total_rows,
            "errors": errors,
        },
    }
