from __future__ import annotations

from decimal import Decimal
from typing import Any
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import joinedload

from apps.api.src.core.database import get_db
from apps.api.src.infrastructure.db.models import (
    Cart,
    CartItem,
    InventoryLevel,
    Product,
    ProductImage,
    ProductVariant,
)

router = APIRouter()


class AddItemRequest(BaseModel):
    variant_id: str
    quantity: int = 1


class ApplyCouponRequest(BaseModel):
    code: str


@router.post("")
async def create_cart(db: AsyncSession = Depends(get_db)) -> dict[str, Any]:
    cart = Cart(
        id=uuid4(),
        session_id=f"session_{uuid4().hex[:12]}",
    )
    db.add(cart)
    await db.commit()
    return _cart_to_dict(cart)


@router.get("/{cart_id}")
async def get_cart(cart_id: str, db: AsyncSession = Depends(get_db)) -> dict[str, Any]:
    result = await db.execute(
        select(Cart)
        .options(joinedload(Cart.items))
        .where(Cart.id == UUID(cart_id))
    )
    cart = result.unique().scalar_one_or_none()
    if not cart:
        raise HTTPException(status_code=404, detail="Cart not found")
    return _cart_to_dict(cart)


@router.post("/{cart_id}/items")
async def add_item(
    cart_id: str,
    body: AddItemRequest,
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    # Get cart
    cart_result = await db.execute(
        select(Cart).options(joinedload(Cart.items)).where(Cart.id == UUID(cart_id))
    )
    cart = cart_result.unique().scalar_one_or_none()
    if not cart:
        raise HTTPException(status_code=404, detail="Cart not found")

    # Get variant with product
    variant_result = await db.execute(
        select(ProductVariant)
        .join(Product)
        .options(joinedload(ProductVariant.product).joinedload(Product.images))
        .where(ProductVariant.id == UUID(body.variant_id))
    )
    variant = variant_result.unique().scalar_one_or_none()
    if not variant:
        raise HTTPException(status_code=404, detail="Variant not found")

    # Check stock
    stock_result = await db.execute(
        select(InventoryLevel).where(
            InventoryLevel.variant_id == variant.id
        )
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
        (item for item in cart.items if str(item.variant_id) == body.variant_id),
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

    await db.commit()

    # Refresh cart
    result = await db.execute(
        select(Cart)
        .options(joinedload(Cart.items))
        .where(Cart.id == UUID(cart_id))
    )
    cart = result.unique().scalar_one()
    _recalculate_cart(cart)
    await db.commit()

    return _cart_to_dict(cart)


@router.patch("/{cart_id}/items/{item_id}")
async def update_item(
    cart_id: str,
    item_id: str,
    body: AddItemRequest,
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    result = await db.execute(
        select(Cart)
        .options(joinedload(Cart.items))
        .where(Cart.id == UUID(cart_id))
    )
    cart = result.unique().scalar_one_or_none()
    if not cart:
        raise HTTPException(status_code=404, detail="Cart not found")

    item = next(
        (item for item in cart.items if str(item.id) == item_id),
        None,
    )
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")

    if body.quantity <= 0:
        await db.delete(item)
    else:
        item.quantity = body.quantity
        item.total_price = Decimal(str(body.quantity)) * item.unit_price

    await db.commit()

    result = await db.execute(
        select(Cart)
        .options(joinedload(Cart.items))
        .where(Cart.id == UUID(cart_id))
    )
    cart = result.unique().scalar_one()
    _recalculate_cart(cart)
    await db.commit()

    return _cart_to_dict(cart)


@router.delete("/{cart_id}/items/{item_id}")
async def remove_item(
    cart_id: str,
    item_id: str,
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    result = await db.execute(
        select(Cart)
        .options(joinedload(Cart.items))
        .where(Cart.id == UUID(cart_id))
    )
    cart = result.unique().scalar_one_or_none()
    if not cart:
        raise HTTPException(status_code=404, detail="Cart not found")

    item = next(
        (item for item in cart.items if str(item.id) == item_id),
        None,
    )
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")

    await db.delete(item)
    await db.commit()

    result = await db.execute(
        select(Cart)
        .options(joinedload(Cart.items))
        .where(Cart.id == UUID(cart_id))
    )
    cart = result.unique().scalar_one()
    _recalculate_cart(cart)
    await db.commit()

    return _cart_to_dict(cart)


@router.post("/{cart_id}/coupons")
async def apply_coupon(
    cart_id: str,
    body: ApplyCouponRequest,
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    from apps.api.src.infrastructure.db.models import Promotion

    result = await db.execute(
        select(Cart)
        .options(joinedload(Cart.items))
        .where(Cart.id == UUID(cart_id))
    )
    cart = result.unique().scalar_one_or_none()
    if not cart:
        raise HTTPException(status_code=404, detail="Cart not found")

    # Find promotion by coupon code
    promo_result = await db.execute(
        select(Promotion).where(
            Promotion.coupon_code == body.code,
            Promotion.is_active == True,
        )
    )
    promotion = promo_result.scalar_one_or_none()

    if not promotion:
        raise HTTPException(status_code=400, detail="Invalid coupon code")

    # Validate cart subtotal meets minimum
    _recalculate_cart(cart)
    if cart.subtotal < promotion.min_cart_total:
        raise HTTPException(
            status_code=400,
            detail=f"Cart total must be at least {promotion.min_cart_total}",
        )

    # Apply discount
    if promotion.type == "percentage_discount":
        cart.discount = cart.subtotal * (promotion.discount_value / Decimal("100"))
    elif promotion.type == "fixed_discount":
        cart.discount = promotion.discount_value
    elif promotion.type == "free_shipping":
        cart.discount = cart.shipping_cost

    cart.coupon_code = body.code
    _recalculate_cart(cart)
    await db.commit()

    return _cart_to_dict(cart)


@router.delete("/{cart_id}/coupons/{code}")
async def remove_coupon(
    cart_id: str,
    code: str,
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    result = await db.execute(
        select(Cart)
        .options(joinedload(Cart.items))
        .where(Cart.id == UUID(cart_id))
    )
    cart = result.unique().scalar_one_or_none()
    if not cart:
        raise HTTPException(status_code=404, detail="Cart not found")

    cart.coupon_code = ""
    cart.discount = Decimal("0")
    _recalculate_cart(cart)
    await db.commit()

    return _cart_to_dict(cart)


# ============================================================
# Helpers
# ============================================================


def _recalculate_cart(cart: Cart) -> None:
    cart.subtotal = sum(
        (item.total_price for item in cart.items), Decimal("0")
    )
    cart.total = cart.subtotal - cart.discount + cart.shipping_cost
    if cart.total < Decimal("0"):
        cart.total = Decimal("0")


def _cart_to_dict(cart: Cart) -> dict[str, Any]:
    return {
        "data": {
            "id": str(cart.id),
            "session_id": cart.session_id,
            "customer_id": str(cart.customer_id) if cart.customer_id else None,
            "subtotal": float(cart.subtotal),
            "discount": float(cart.discount),
            "shipping_cost": float(cart.shipping_cost),
            "total": float(cart.total),
            "coupon_code": cart.coupon_code or None,
            "item_count": sum(i.quantity for i in cart.items),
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
                for item in cart.items
            ],
            "created_at": cart.created_at.isoformat(),
            "updated_at": cart.updated_at.isoformat(),
        }
    }
