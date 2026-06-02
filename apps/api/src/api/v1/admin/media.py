from __future__ import annotations

import base64
from typing import Any
from uuid import UUID, uuid4

import httpx
from fastapi import APIRouter, Depends, Form, HTTPException, UploadFile
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from apps.api.src.api.v1.dependencies.auth import require_auth, require_permission, require_store
from apps.api.src.core.database import get_db
from apps.api.src.infrastructure.db.models import Product, ProductImage, Store
from apps.api.src.infrastructure.services.minio_client import minio_storage

router = APIRouter(dependencies=[Depends(require_auth)])

ALLOWED_IMAGE_TYPES = {"image/jpeg", "image/png", "image/webp", "image/avif"}
MAX_IMAGE_SIZE = 10 * 1024 * 1024  # 10MB


@router.post(
    "/products/{product_id}/images", dependencies=[Depends(require_permission("manage_products"))]
)
async def upload_product_image(
    product_id: str,
    file: UploadFile,
    alt_text: str = "",
    is_primary: bool = False,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    result = await db.execute(
        select(Product).where(Product.id == UUID(product_id), Product.store_id == store.id)
    )
    product = result.scalar_one_or_none()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

    if file.content_type and file.content_type not in ALLOWED_IMAGE_TYPES:
        raise HTTPException(status_code=400, detail="Invalid image type")

    contents = await file.read()
    if len(contents) > MAX_IMAGE_SIZE:
        raise HTTPException(status_code=400, detail="File too large (max 10MB)")

    # Upload to MinIO
    url = await minio_storage.upload(
        contents,
        content_type=file.content_type or "image/jpeg",
        prefix="products",
        object_name=f"{product.slug}-{uuid4().hex[:8]}",
    )

    # Determine sort order
    count_result = await db.execute(
        select(ProductImage).where(ProductImage.product_id == UUID(product_id))
    )
    existing_count = len(count_result.scalars().all())
    sort_order = existing_count

    # If setting as primary, unset others
    if is_primary:
        existing = await db.execute(
            select(ProductImage).where(
                ProductImage.product_id == UUID(product_id),
                ProductImage.is_primary.is_(True),
            )
        )
        for img in existing.scalars().all():
            img.is_primary = False

    image = ProductImage(
        id=uuid4(),
        product_id=UUID(product_id),
        url=url,
        alt_text=alt_text,
        sort_order=sort_order,
        is_primary=is_primary or existing_count == 0,  # First image is primary
    )
    db.add(image)
    await db.commit()
    await db.refresh(image)

    return {
        "data": {
            "id": str(image.id),
            "url": image.url,
            "alt_text": image.alt_text,
            "sort_order": image.sort_order,
            "is_primary": image.is_primary,
        }
    }


@router.post(
    "/products/{product_id}/images/url",
    dependencies=[Depends(require_permission("manage_products"))],
)
async def upload_product_image_from_url(
    product_id: str,
    image_url: str = Form(...),
    alt_text: str = Form(""),
    is_primary: bool = Form(False),
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    """Upload a product image by downloading from a URL."""
    result = await db.execute(
        select(Product).where(Product.id == UUID(product_id), Product.store_id == store.id)
    )
    product = result.scalar_one_or_none()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

    # Download image from URL
    try:
        async with httpx.AsyncClient(timeout=30.0, follow_redirects=True) as client:
            response = await client.get(image_url)
            response.raise_for_status()
    except httpx.HTTPError as e:
        raise HTTPException(
            status_code=400,
            detail=f"Failed to download image: {str(e)}",
        ) from e

    content_type = response.headers.get("content-type", "image/jpeg")
    if content_type.split(";")[0].strip() not in ALLOWED_IMAGE_TYPES:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid image type from URL: {content_type}. Allowed: jpeg, png, webp, avif",
        )

    contents = response.content
    if len(contents) > MAX_IMAGE_SIZE:
        raise HTTPException(status_code=400, detail="File too large (max 10MB)")

    # Determine file extension from content type
    ext = "jpg"
    if "png" in content_type:
        ext = "png"
    elif "webp" in content_type:
        ext = "webp"
    elif "avif" in content_type:
        ext = "avif"

    object_name = f"{product.slug}-{uuid4().hex[:8]}.{ext}"
    url = await minio_storage.upload(
        contents,
        content_type=content_type,
        prefix="products",
        object_name=object_name,
    )

    # Determine sort order
    count_result = await db.execute(
        select(ProductImage).where(ProductImage.product_id == UUID(product_id))
    )
    existing_count = len(count_result.scalars().all())
    sort_order = existing_count

    # If setting as primary, unset others
    if is_primary:
        existing = await db.execute(
            select(ProductImage).where(
                ProductImage.product_id == UUID(product_id),
                ProductImage.is_primary.is_(True),
            )
        )
        for img in existing.scalars().all():
            img.is_primary = False

    image = ProductImage(
        id=uuid4(),
        product_id=UUID(product_id),
        url=url,
        alt_text=alt_text,
        sort_order=sort_order,
        is_primary=is_primary or existing_count == 0,
    )
    db.add(image)
    await db.commit()
    await db.refresh(image)

    return {
        "data": {
            "id": str(image.id),
            "url": image.url,
            "alt_text": image.alt_text,
            "sort_order": image.sort_order,
            "is_primary": image.is_primary,
        }
    }


@router.post(
    "/products/{product_id}/images/base64",
    dependencies=[Depends(require_permission("manage_products"))],
)
async def upload_product_image_base64(
    product_id: str,
    image_data: str = Form(...),
    alt_text: str = Form(""),
    is_primary: bool = Form(False),
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    """Upload a product image from a base64-encoded data URI."""
    result = await db.execute(
        select(Product).where(Product.id == UUID(product_id), Product.store_id == store.id)
    )
    product = result.scalar_one_or_none()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

    # Parse data URI: data:image/png;base64,XXXXX
    # or raw base64 string
    content_type = "image/png"
    b64_data = image_data

    if image_data.startswith("data:"):
        if "," in image_data:
            header, b64_data = image_data.split(",", 1)
            mime_part = header.split(":")[1] if ":" in header else ""
            if mime_part:
                content_type = mime_part.split(";")[0]
        else:
            b64_data = image_data
    else:
        # Raw base64 — no header
        content_type = "image/png"

    if content_type not in ALLOWED_IMAGE_TYPES:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid image type: {content_type}. Allowed: jpeg, png, webp, avif",
        )

    try:
        contents = base64.b64decode(b64_data)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid base64 data") from None

    if len(contents) > MAX_IMAGE_SIZE:
        raise HTTPException(status_code=400, detail="File too large (max 10MB)")

    # Determine file extension
    ext = "jpg"
    if "png" in content_type:
        ext = "png"
    elif "webp" in content_type:
        ext = "webp"
    elif "avif" in content_type:
        ext = "avif"

    object_name = f"{product.slug}-{uuid4().hex[:8]}.{ext}"
    url = await minio_storage.upload(
        contents,
        content_type=content_type,
        prefix="products",
        object_name=object_name,
    )

    # Determine sort order
    count_result = await db.execute(
        select(ProductImage).where(ProductImage.product_id == UUID(product_id))
    )
    existing_count = len(count_result.scalars().all())
    sort_order = existing_count

    # If setting as primary, unset others
    if is_primary:
        existing = await db.execute(
            select(ProductImage).where(
                ProductImage.product_id == UUID(product_id),
                ProductImage.is_primary.is_(True),
            )
        )
        for img in existing.scalars().all():
            img.is_primary = False

    image = ProductImage(
        id=uuid4(),
        product_id=UUID(product_id),
        url=url,
        alt_text=alt_text,
        sort_order=sort_order,
        is_primary=is_primary or existing_count == 0,
    )
    db.add(image)
    await db.commit()
    await db.refresh(image)

    return {
        "data": {
            "id": str(image.id),
            "url": image.url,
            "alt_text": image.alt_text,
            "sort_order": image.sort_order,
            "is_primary": image.is_primary,
        }
    }


@router.patch("/images/{image_id}", dependencies=[Depends(require_permission("manage_products"))])
async def update_image(
    image_id: str,
    alt_text: str | None = None,
    is_primary: bool | None = None,
    sort_order: int | None = None,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    result = await db.execute(
        select(ProductImage)
        .join(ProductImage.product)
        .where(ProductImage.id == UUID(image_id), Product.store_id == store.id)
    )
    image = result.scalar_one_or_none()
    if not image:
        raise HTTPException(status_code=404, detail="Image not found")

    if alt_text is not None:
        image.alt_text = alt_text

    if is_primary is not None and is_primary:
        # Unset other primary images
        existing = await db.execute(
            select(ProductImage).where(
                ProductImage.product_id == image.product_id,
                ProductImage.is_primary.is_(True),
            )
        )
        for img in existing.scalars().all():
            img.is_primary = False
        image.is_primary = True

    if sort_order is not None:
        image.sort_order = sort_order

    await db.commit()
    await db.refresh(image)

    return {
        "data": {
            "id": str(image.id),
            "url": image.url,
            "alt_text": image.alt_text,
            "sort_order": image.sort_order,
            "is_primary": image.is_primary,
        }
    }


@router.delete("/images/{image_id}", dependencies=[Depends(require_permission("manage_products"))])
async def delete_image(
    image_id: str,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    result = await db.execute(
        select(ProductImage)
        .join(ProductImage.product)
        .where(ProductImage.id == UUID(image_id), Product.store_id == store.id)
    )
    image = result.scalar_one_or_none()
    if not image:
        raise HTTPException(status_code=404, detail="Image not found")

    # Delete from MinIO
    object_path = minio_storage.extract_path_from_url(image.url)
    await minio_storage.delete(object_path)

    await db.delete(image)
    await db.commit()

    return {"data": {"id": image_id, "deleted": True}}


@router.post("/images/reorder", dependencies=[Depends(require_permission("manage_products"))])
async def reorder_images(
    image_ids: list[str],
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    """Re-order product images by providing ordered list of image IDs."""
    # Verify all images belong to products in this store
    uuids = [UUID(img_id) for img_id in image_ids]
    valid_images = await db.execute(
        select(ProductImage.id)
        .join(ProductImage.product)
        .where(ProductImage.id.in_(uuids), Product.store_id == store.id)
    )
    valid_ids = {str(r[0]) for r in valid_images.all()}

    for idx, img_id in enumerate(image_ids):
        if img_id not in valid_ids:
            continue
        result = await db.execute(select(ProductImage).where(ProductImage.id == UUID(img_id)))
        image = result.scalar_one_or_none()
        if image:
            image.sort_order = idx

    await db.commit()
    return {"data": {"reordered": True}}


@router.post("/upload")
async def upload_media_file(
    file: UploadFile,
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    """Upload any asset (e.g. store logo or favicon) to MinIO."""
    if file.content_type and file.content_type not in ALLOWED_IMAGE_TYPES:
        raise HTTPException(status_code=400, detail="Invalid image type")

    contents = await file.read()
    if len(contents) > MAX_IMAGE_SIZE:
        raise HTTPException(status_code=400, detail="File too large (max 10MB)")

    # Upload to MinIO under assets prefix
    url = await minio_storage.upload(
        contents,
        content_type=file.content_type or "image/jpeg",
        prefix="assets",
        object_name=f"{store.slug}-{uuid4().hex[:8]}",
    )

    return {"url": url}
