from __future__ import annotations

from datetime import UTC, datetime, timedelta
from decimal import Decimal
from typing import Any
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from apps.api.src.api.v1.dependencies.auth import require_auth, require_permission, require_store
from apps.api.src.api.v1.dependencies.features import require_feature
from apps.api.src.core.database import get_db
from apps.api.src.domain.commerce_events import emit_commerce_event
from apps.api.src.infrastructure.cache.catalog import catalog_cache
from apps.api.src.infrastructure.db.models import Product, Promotion, Store

router = APIRouter(dependencies=[Depends(require_auth)])

FLASH_PIX_CODE = "PIXRELAMPAGO"


class FlashPixCreate(BaseModel):
    name: str = "Pix Relâmpago"
    product_ids: list[str] = Field(min_length=1)
    discount_percent: float = Field(gt=0, le=90)
    duration_hours: int = Field(gt=0, le=168)


def _public_base_url(request: Request) -> str:
    origin = request.headers.get("origin") or request.headers.get("referer")
    if origin:
        return origin.rstrip("/")
    return str(request.base_url).rstrip("/").removesuffix("/api/v1")


@router.post(
    "/campaigns/flash-pix",
    dependencies=[Depends(require_permission("manage_promotions")), Depends(require_feature("coupons"))],
)
async def create_flash_pix_campaign(
    body: FlashPixCreate,
    request: Request,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    product_uuid_ids = [UUID(product_id) for product_id in body.product_ids]
    result = await db.execute(
        select(Product).where(Product.id.in_(product_uuid_ids), Product.store_id == store.id)
    )
    products = result.scalars().all()
    if len(products) != len(product_uuid_ids):
        raise HTTPException(status_code=404, detail="Produto da campanha não encontrado nesta loja")

    now = datetime.now(UTC)
    ends_at = now + timedelta(hours=body.duration_hours)
    promo = Promotion(
        id=uuid4(),
        store_id=store.id,
        name=body.name,
        description="Campanha Pix Relâmpago: desconto aplicado somente no pagamento Pix.",
        type="flash_pix",
        discount_value=Decimal(str(body.discount_percent)),
        coupon_code=FLASH_PIX_CODE,
        starts_at=now,
        ends_at=ends_at,
        is_active=True,
        priority=100,
        stackable=False,
        eligible_product_ids=",".join(str(product.id) for product in products),
    )
    db.add(promo)
    await emit_commerce_event(
        db,
        event="campaign.flash_pix_created",
        store_id=store.id,
        tenant_id=store.tenant_id,
        aggregate_type="promotion",
        aggregate_id=promo.id,
        payload={"discount_percent": body.discount_percent, "duration_hours": body.duration_hours},
    )
    await db.commit()
    await catalog_cache.invalidate(store.slug)

    campaign_link = f"{_public_base_url(request)}/produtos?campaign={FLASH_PIX_CODE}"
    product_names = ", ".join(product.name for product in products[:3])
    whatsapp_message = (
        f"⚡ Pix Relâmpago na {store.name}!\n"
        f"{body.discount_percent:g}% OFF no Pix em: {product_names}.\n"
        f"Válido até {ends_at.strftime('%d/%m/%Y %H:%M')}.\n"
        f"Compre aqui: {campaign_link}"
    )

    return {
        "data": {
            "id": str(promo.id),
            "type": promo.type,
            "name": promo.name,
            "discount_percent": float(promo.discount_value),
            "starts_at": promo.starts_at.isoformat(),
            "ends_at": promo.ends_at.isoformat(),
            "coupon_code": promo.coupon_code,
            "product_ids": [str(product.id) for product in products],
            "campaign_link": campaign_link,
            "whatsapp_message": whatsapp_message,
        }
    }
