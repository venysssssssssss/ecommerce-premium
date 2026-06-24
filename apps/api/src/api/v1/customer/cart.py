from __future__ import annotations

import json
from decimal import Decimal
from typing import Any
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import joinedload

from apps.api.src.api.v1.dependencies.auth import require_public_store
from apps.api.src.core.database import get_db
from apps.api.src.domain.commerce_events import emit_commerce_event
from apps.api.src.infrastructure.db.models import (
    Cart,
    CartItem,
    InventoryLevel,
    Product,
    ProductVariant,
    Store,
)

router = APIRouter()


class AddItemRequest(BaseModel):
    variant_id: str
    quantity: int = 1


class ApplyCouponRequest(BaseModel):
    code: str


@router.post("")
async def create_cart(
    store: Store = Depends(require_public_store),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    cart = Cart(
        id=uuid4(),
        session_id=f"session_{uuid4().hex[:12]}",
        store_id=store.id,
    )
    db.add(cart)
    await emit_commerce_event(
        db,
        event="cart.created",
        store_id=store.id,
        tenant_id=store.tenant_id,
        aggregate_type="cart",
        aggregate_id=cart.id,
        payload={"source": "storefront"},
    )
    await db.commit()
    return _cart_to_dict(cart, _items=[])


@router.get("/{cart_id}")
async def get_cart(
    cart_id: str,
    store: Store = Depends(require_public_store),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    cart, items = await _load_cart_with_items(cart_id, db)
    if not cart or cart.store_id != store.id:
        raise HTTPException(status_code=404, detail="Cart not found")
    return _cart_to_dict(cart, _items=items)


@router.post("/{cart_id}/items")
async def add_item(
    cart_id: str,
    body: AddItemRequest,
    store: Store = Depends(require_public_store),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    cart, items = await _load_cart_with_items(cart_id, db)
    if not cart or cart.store_id != store.id:
        raise HTTPException(status_code=404, detail="Cart not found")

    # Get variant with product (must belong to the same store as the cart)
    variant_result = await db.execute(
        select(ProductVariant)
        .join(Product)
        .options(joinedload(ProductVariant.product).joinedload(Product.images))
        .where(
            ProductVariant.id == UUID(body.variant_id),
            Product.store_id == cart.store_id,
        )
    )
    variant = variant_result.unique().scalar_one_or_none()
    if not variant:
        raise HTTPException(status_code=404, detail="Variant not found")

    # Check stock
    stock_result = await db.execute(
        select(InventoryLevel).where(InventoryLevel.variant_id == variant.id)
    )
    stock = stock_result.scalar_one_or_none()
    available = stock.available_quantity if stock else 0

    if body.quantity > available:
        raise HTTPException(
            status_code=409,
            detail=f"Insufficient stock. Available: {available}, Requested: {body.quantity}",
        )

    # Check if item already in cart
    existing_item = next(
        (item for item in items if str(item.variant_id) == body.variant_id),
        None,
    )

    price = variant.promotional_price or variant.price
    primary_image = next(
        (img.url for img in sorted(variant.product.images, key=lambda x: x.sort_order)),
        "",
    )

    if existing_item:
        existing_item.quantity += body.quantity
        existing_item.total_price = Decimal(str(existing_item.quantity)) * price
        existing_item.unit_price = price
    else:
        item = CartItem(
            id=uuid4(),
            cart_id=cart.id,
            variant_id=variant.id,
            product_id=variant.product_id,
            product_name=variant.product.name,
            variant_name=variant.name,
            sku=variant.sku,
            quantity=body.quantity,
            unit_price=price,
            total_price=Decimal(str(body.quantity)) * price,
            image_url=primary_image,
        )
        db.add(item)
        items.append(item)

    await db.commit()
    cart = _recalc(cart, items)
    await db.commit()
    return _cart_to_dict(cart, _items=items)


@router.patch("/{cart_id}/items/{item_id}")
async def update_item(
    cart_id: str,
    item_id: str,
    body: AddItemRequest,
    store: Store = Depends(require_public_store),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    cart, items = await _load_cart_with_items(cart_id, db)
    if not cart or cart.store_id != store.id:
        raise HTTPException(status_code=404, detail="Cart not found")

    item = next((i for i in items if str(i.id) == item_id), None)
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")

    if body.quantity <= 0:
        await db.delete(item)
        items.remove(item)
    else:
        item.quantity = body.quantity
        item.total_price = Decimal(str(body.quantity)) * item.unit_price

    await db.commit()
    cart = _recalc(cart, items)
    await db.commit()
    return _cart_to_dict(cart, _items=items)


@router.delete("/{cart_id}/items/{item_id}")
async def remove_item(
    cart_id: str,
    item_id: str,
    store: Store = Depends(require_public_store),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    cart, items = await _load_cart_with_items(cart_id, db)
    if not cart or cart.store_id != store.id:
        raise HTTPException(status_code=404, detail="Cart not found")

    item = next((i for i in items if str(i.id) == item_id), None)
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")

    await db.delete(item)
    await db.commit()
    return _cart_to_dict(cart, _items=[i for i in items if i.id != item.id])


@router.post("/{cart_id}/coupons")
async def apply_coupon(
    cart_id: str,
    body: ApplyCouponRequest,
    store: Store = Depends(require_public_store),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    from apps.api.src.domain.promotions.engine import (
        CartContext,
        CartItemInfo,
        promotion_engine,
    )

    cart, items = await _load_cart_with_items(cart_id, db)
    if not cart or cart.store_id != store.id:
        raise HTTPException(status_code=404, detail="Cart not found")

    if not items:
        raise HTTPException(status_code=400, detail="Cart is empty")

    # Recalc cart first
    cart = _recalc(cart, items)

    # Collect unique product IDs to fetch category/brand info
    product_ids = list({str(item.product_id) for item in items if item.product_id})
    product_info: dict[str, dict] = {}
    if product_ids:
        from apps.api.src.infrastructure.db.models import Product

        prod_result = await db.execute(
            select(Product).where(Product.id.in_([UUID(pid) for pid in product_ids]))
        )
        for p in prod_result.scalars().all():
            product_info[str(p.id)] = {
                "category_id": str(p.category_id) if p.category_id else None,
                "brand_id": str(p.brand_id) if p.brand_id else None,
            }

    # Build cart context for promotion engine with real category/brand data
    cart_context = CartContext(
        items=[
            CartItemInfo(
                variant_id=str(item.variant_id) if item.variant_id else "",
                product_id=str(item.product_id) if item.product_id else None,
                category_id=(
                    product_info.get(str(item.product_id), {}).get("category_id")
                    if item.product_id
                    else None
                ),
                brand_id=(
                    product_info.get(str(item.product_id), {}).get("brand_id")
                    if item.product_id
                    else None
                ),
                unit_price=item.unit_price,
                quantity=item.quantity,
                total_price=item.total_price,
            )
            for item in items
        ],
        subtotal=cart.subtotal,
        total=cart.total,
    )

    # Validate coupon with promotion engine
    result = await promotion_engine.validate_coupon(
        coupon_code=body.code,
        cart=cart_context,
        db=db,
    )

    if not result or not result.applied:
        reason = result.reason if result else "Invalid coupon code"
        raise HTTPException(status_code=400, detail=f"Cupom inválido: {reason}")

    # Apply discount
    cart.discount = result.discount_amount
    cart.coupon_code = body.code
    cart = _recalc(cart, items)
    await db.commit()

    return _cart_to_dict(cart, _items=items)


@router.delete("/{cart_id}/coupons/{code}")
async def remove_coupon(
    cart_id: str,
    code: str,
    store: Store = Depends(require_public_store),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    cart, items = await _load_cart_with_items(cart_id, db)
    if not cart or cart.store_id != store.id:
        raise HTTPException(status_code=404, detail="Cart not found")

    cart.coupon_code = ""
    cart.discount = Decimal("0")
    cart = _recalc(cart, items)
    await db.commit()
    return _cart_to_dict(cart, _items=items)


class ShippingCalcRequest(BaseModel):
    zip_code: str
    service: str | None = None  # pick a specific option; default = cheapest


_DEFAULT_ITEM_WEIGHT_G = 300


async def _cart_package_weight(items: list[CartItem], db: AsyncSession) -> int:
    """Total package weight (grams) from variant weights, with a sane default."""
    variant_ids = [i.variant_id for i in items if i.variant_id]
    weights: dict[UUID, int] = {}
    if variant_ids:
        rows = await db.execute(
            select(ProductVariant.id, ProductVariant.weight_grams).where(
                ProductVariant.id.in_(variant_ids)
            )
        )
        weights = {vid: (w or 0) for vid, w in rows.all()}
    total = 0
    for item in items:
        vid = item.variant_id
        unit = (weights.get(vid, 0) if vid is not None else 0) or _DEFAULT_ITEM_WEIGHT_G
        total += unit * max(item.quantity, 1)
    return max(total, _DEFAULT_ITEM_WEIGHT_G)


@router.post("/{cart_id}/shipping")
async def calculate_cart_shipping(
    cart_id: str,
    body: ShippingCalcRequest,
    store: Store = Depends(require_public_store),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    from apps.api.src.infrastructure.shipping import (
        ShippingPackage,
        get_origin_cep,
        get_shipping_provider,
        normalize_cep,
    )

    cart, items = await _load_cart_with_items(cart_id, db)
    if not cart or cart.store_id != store.id:
        raise HTTPException(status_code=404, detail="Cart not found")

    try:
        dest_cep = normalize_cep(body.zip_code)
    except ValueError:
        raise HTTPException(status_code=422, detail="CEP inválido") from None

    try:
        s_data = json.loads(store.settings) if store.settings else {}
    except Exception:
        s_data = {}
    free_shipping_min = float(s_data.get("free_shipping_min_total") or 0.0)

    package = ShippingPackage(weight_grams=await _cart_package_weight(items, db))
    provider = get_shipping_provider(store)
    try:
        options = await provider.quote(
            origin_cep=get_origin_cep(store), dest_cep=dest_cep, package=package
        )
    except Exception:
        options = []

    if not options:
        raise HTTPException(status_code=502, detail="Não foi possível calcular o frete")

    # Persist the requested service if given, else the cheapest option.
    selected = min(options, key=lambda o: o.cost)
    if body.service:
        selected = next((o for o in options if o.service == body.service), selected)
    free = free_shipping_min > 0 and float(cart.subtotal) >= free_shipping_min
    cart.shipping_cost = Decimal("0.00") if free else selected.cost
    cart.shipping_days = selected.days
    cart.shipping_service = "Grátis" if free else selected.service
    _recalc(cart, items)
    await db.commit()

    payload = _cart_to_dict(cart, _items=items)
    payload["data"]["shipping_options"] = [o.as_dict() for o in options]
    payload["data"]["shipping_free_applied"] = free
    return payload


# ============================================================

# Helpers
# ============================================================


async def _load_cart_with_items(
    cart_id: str, db: AsyncSession
) -> tuple[Cart | None, list[CartItem]]:
    """Load cart and its items via separate queries to avoid async lazy-load issues."""
    cart_result = await db.execute(select(Cart).where(Cart.id == UUID(cart_id)))
    cart = cart_result.scalar_one_or_none()
    if not cart:
        return None, []

    items_result = await db.execute(select(CartItem).where(CartItem.cart_id == cart.id))
    items = list(items_result.scalars().all())
    return cart, items


def _recalc(cart: Cart, items: list[CartItem]) -> Cart:
    cart.subtotal = sum((item.total_price for item in items), Decimal("0"))
    cart.total = cart.subtotal - cart.discount + cart.shipping_cost
    if cart.total < Decimal("0"):
        cart.total = Decimal("0")
    return cart


def _cart_to_dict(cart: Cart, _items: list[CartItem]) -> dict[str, Any]:
    return {
        "data": {
            "id": str(cart.id),
            "session_id": cart.session_id,
            "customer_id": str(cart.customer_id) if cart.customer_id else None,
            "subtotal": float(cart.subtotal),
            "discount": float(cart.discount),
            "shipping_cost": float(cart.shipping_cost),
            "shipping_days": cart.shipping_days,
            "shipping_service": cart.shipping_service or None,
            "total": float(cart.total),
            "coupon_code": cart.coupon_code or None,
            "expires_at": cart.expires_at.isoformat() if cart.expires_at else None,
            "item_count": sum(i.quantity for i in _items),
            "items": [
                {
                    "id": str(item.id),
                    "variant_id": str(item.variant_id) if item.variant_id else None,
                    "product_id": str(item.product_id) if item.product_id else None,
                    "product_name": item.product_name,
                    "variant_name": item.variant_name,
                    "sku": item.sku,
                    "quantity": item.quantity,
                    "unit_price": float(item.unit_price),
                    "total_price": float(item.total_price),
                    "image_url": item.image_url,
                }
                for item in _items
            ],
            "created_at": cart.created_at.isoformat(),
            "updated_at": cart.updated_at.isoformat(),
        }
    }
