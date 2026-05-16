"""Bulk import/export endpoints for products."""

from __future__ import annotations

import csv
import io
from typing import Any
from uuid import uuid4

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from fastapi.responses import StreamingResponse
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from apps.api.src.api.v1.dependencies.auth import require_auth, require_permission, require_store
from apps.api.src.core.database import get_db
from apps.api.src.infrastructure.db.models import Product, ProductVariant, Store

router = APIRouter(
    dependencies=[Depends(require_auth), Depends(require_permission("manage_products"))]
)


@router.get("/products/export")
async def export_products(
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
    """Import products from CSV file."""
    if not file.filename or not file.filename.endswith(".csv"):
        raise HTTPException(status_code=422, detail="Only CSV files are accepted")

    content = await file.read()
    try:
        text = content.decode("utf-8")
    except UnicodeDecodeError:
        raise HTTPException(status_code=422, detail="File must be UTF-8 encoded") from None

    reader = csv.DictReader(io.StringIO(text))
    created = 0
    errors = []

    for i, row in enumerate(reader):
        try:
            name = row.get("name", "").strip()
            if not name:
                errors.append(f"Row {i + 1}: name is required")
                continue

            slug = row.get("slug", "").strip() or name.lower().replace(" ", "-")

            # Check slug uniqueness
            existing = (
                await db.execute(
                    select(Product).where(Product.slug == slug, Product.store_id == store.id)
                )
            ).scalar_one_or_none()
            if existing:
                errors.append(f"Row {i + 1}: slug '{slug}' already exists")
                continue

            price_str = row.get("price", "0")
            try:
                price = float(price_str)
            except ValueError:
                price = 0

            product = Product(
                id=uuid4(),
                store_id=store.id,
                name=name,
                slug=slug,
                status="draft",
                short_description=row.get("description", ""),
            )
            db.add(product)

            variant = ProductVariant(
                id=uuid4(),
                product_id=product.id,
                sku=row.get("sku", "") or slug.upper(),
                name=name,
                price=price,
            )
            db.add(variant)
            created += 1
        except Exception as e:
            errors.append(f"Row {i + 1}: {e}")

    await db.commit()

    return {
        "data": {"created": created, "errors": errors},
    }
