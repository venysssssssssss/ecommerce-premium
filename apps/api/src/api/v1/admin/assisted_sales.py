from __future__ import annotations

from datetime import UTC, datetime, timedelta
from decimal import Decimal
from typing import Any
from urllib.parse import quote, urlparse
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import joinedload

from apps.api.src.api.v1.dependencies.auth import require_auth, require_permission, require_store
from apps.api.src.core.database import get_db
from apps.api.src.core.logging import get_logger
from apps.api.src.domain.commerce_events import emit_commerce_event
from apps.api.src.infrastructure.db.models import (
    InventoryLevel,
    Order,
    OrderAddress,
    OrderItem,
    OrderPayment,
    OrderStatusHistory,
    Product,
    ProductVariant,
    StockReservation,
    Store,
)
from apps.api.src.infrastructure.payments.factory import get_payment_provider

router = APIRouter(
    dependencies=[Depends(require_auth), Depends(require_permission("manage_orders"))]
)
logger = get_logger(__name__)


class AssistedSaleCustomer(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    phone: str = Field(min_length=8, max_length=50)
    email: str = ""


class AssistedSaleItem(BaseModel):
    variant_id: str
    quantity: int = Field(default=1, ge=1, le=999)


class AssistedSaleShipping(BaseModel):
    street: str = ""
    number: str = ""
    neighborhood: str = ""
    city: str = ""
    state: str = ""
    zip_code: str = ""


class AssistedSaleCreate(BaseModel):
    customer: AssistedSaleCustomer
    items: list[AssistedSaleItem] = Field(min_length=1)
    shipping_method: str = "store_pickup"
    shipping: AssistedSaleShipping | None = None
    payment_method: str = "pix"
    notes: str = ""


def _parse_uuid(value: str, field: str) -> UUID:
    try:
        return UUID(value)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=f"{field} inválido") from exc


def _public_base_url(request: Request) -> str:
    origin = request.headers.get("origin", "").strip()
    if origin.startswith(("http://", "https://")):
        return origin.rstrip("/")

    referer = request.headers.get("referer", "").strip()
    parsed = urlparse(referer)
    if parsed.scheme in {"http", "https"} and parsed.netloc:
        return f"{parsed.scheme}://{parsed.netloc}"

    return str(request.base_url).rstrip("/")


def _format_brl(amount: Decimal) -> str:
    formatted = f"{amount.quantize(Decimal('0.01')):,.2f}"
    return "R$ " + formatted.replace(",", "X").replace(".", ",").replace("X", ".")


def _customer_whatsapp_digits(phone: str) -> str:
    digits = "".join(ch for ch in phone if ch.isdigit())
    if len(digits) in {10, 11}:
        return f"55{digits}"
    return digits


def _wa_me_url(phone: str, message: str) -> str:
    digits = _customer_whatsapp_digits(phone)
    if not digits:
        raise HTTPException(status_code=400, detail="Telefone WhatsApp do cliente inválido")
    return f"https://wa.me/{digits}?text={quote(message)}"


def _message(
    *,
    store: Store,
    order: Order,
    items: list[OrderItem],
    payment_link: str,
    pix_code: str | None,
) -> str:
    lines = [
        f"Olá, {order.customer_name}! Seu pedido {order.order_number} na {store.name} está pronto.",
    ]
    for item in items[:8]:
        lines.append(f"- {item.quantity}x {item.product_name} — {_format_brl(item.total_price)}")
    if len(items) > 8:
        lines.append(f"- +{len(items) - 8} itens")
    lines.append(f"Total: {_format_brl(order.total)}")
    if pix_code:
        lines.append(f"Pix copia e cola: {pix_code}")
    lines.append(f"Acompanhe seu pedido: {payment_link}")
    return "\n".join(lines)


async def _variant_for_store(
    *,
    db: AsyncSession,
    store: Store,
    variant_id: str,
) -> ProductVariant:
    result = await db.execute(
        select(ProductVariant)
        .join(Product)
        .options(joinedload(ProductVariant.product).joinedload(Product.images))
        .where(
            ProductVariant.id == _parse_uuid(variant_id, "variant_id"),
            Product.store_id == store.id,
        )
    )
    variant = result.unique().scalar_one_or_none()
    if variant is None:
        raise HTTPException(status_code=404, detail="Produto/variação não encontrado")
    return variant


async def _reserve_stock(
    *,
    db: AsyncSession,
    variant: ProductVariant,
    quantity: int,
    product_name: str,
) -> None:
    stock_result = await db.execute(
        select(InventoryLevel)
        .where(InventoryLevel.variant_id == variant.id)
        .with_for_update()
    )
    stock = stock_result.scalar_one_or_none()
    available = stock.available_quantity if stock else 0
    if stock is None or available < quantity:
        raise HTTPException(
            status_code=409,
            detail=f"Estoque insuficiente para {product_name}. Disponível: {available}",
        )
    stock.reserved_quantity += quantity


def _order_number() -> str:
    return f"AS{datetime.now(UTC).strftime('%y%m%d')}{uuid4().hex[:6].upper()}"


@router.post("/assisted-sales")
async def create_assisted_sale(
    body: AssistedSaleCreate,
    request: Request,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    if body.payment_method != "pix":
        raise HTTPException(status_code=400, detail="Venda assistida V1 gera pagamento Pix")

    order_id = uuid4()
    subtotal = Decimal("0")
    order_items: list[OrderItem] = []

    for requested_item in body.items:
        variant = await _variant_for_store(
            db=db,
            store=store,
            variant_id=requested_item.variant_id,
        )
        product = variant.product
        product_name = product.name if product else variant.name
        await _reserve_stock(
            db=db,
            variant=variant,
            quantity=requested_item.quantity,
            product_name=product_name,
        )
        db.add(
            StockReservation(
                id=uuid4(),
                order_id=order_id,
                variant_id=variant.id,
                quantity=requested_item.quantity,
                expires_at=datetime.now(UTC) + timedelta(minutes=30),
            )
        )

        unit_price = variant.promotional_price or variant.price
        total_price = unit_price * Decimal(requested_item.quantity)
        subtotal += total_price
        primary_image = ""
        if product and product.images:
            primary_image = next(
                (img.url for img in sorted(product.images, key=lambda img: img.sort_order)),
                "",
            )

        order_items.append(
            OrderItem(
                id=uuid4(),
                order_id=order_id,
                variant_id=variant.id,
                product_name=product_name,
                variant_name=variant.name,
                sku=variant.sku,
                quantity=requested_item.quantity,
                unit_price=unit_price,
                total_price=total_price,
                image_url=primary_image,
            )
        )

    order = Order(
        id=order_id,
        store_id=store.id,
        order_number=_order_number(),
        customer_name=body.customer.name,
        customer_email=body.customer.email,
        customer_phone=body.customer.phone,
        status="pending_payment",
        subtotal=subtotal,
        total=subtotal,
        shipping_method=body.shipping_method,
        notes=body.notes,
    )
    db.add(order)
    for item in order_items:
        db.add(item)

    if body.shipping and (body.shipping.street or body.shipping_method != "store_pickup"):
        db.add(
            OrderAddress(
                id=uuid4(),
                order_id=order.id,
                type="shipping",
                street=body.shipping.street,
                number=body.shipping.number,
                neighborhood=body.shipping.neighborhood,
                city=body.shipping.city,
                state=body.shipping.state,
                zip_code=body.shipping.zip_code,
                recipient_name=body.customer.name,
                recipient_phone=body.customer.phone,
            )
        )

    provider = get_payment_provider(store, method="pix")
    payment_result = await provider.create_payment(
        order_id=str(order.id),
        amount=subtotal,
        method="pix",
        customer={
            "name": body.customer.name,
            "email": body.customer.email,
            "phone": body.customer.phone,
        },
    )
    if not payment_result.success:
        raise HTTPException(
            status_code=502,
            detail=payment_result.error or "Erro ao gerar pagamento Pix",
        )

    payment = OrderPayment(
        id=uuid4(),
        order_id=order.id,
        method="pix",
        provider=provider.provider_name,
        amount=subtotal,
        status=payment_result.status,
        external_id=payment_result.provider_id,
        pix_code=payment_result.pix_code or "",
        pix_qr_code_url=payment_result.pix_qr_url or "",
    )
    db.add(payment)
    db.add(
        OrderStatusHistory(
            order_id=order.id,
            old_status="",
            new_status="pending_payment",
            note="Venda assistida criada no admin",
        )
    )

    payment_link = f"{_public_base_url(request)}/pedido/{order.id}?source=whatsapp"
    message = _message(
        store=store,
        order=order,
        items=order_items,
        payment_link=payment_link,
        pix_code=payment.pix_code or None,
    )

    await emit_commerce_event(
        db,
        event="assisted_sale.created",
        store_id=store.id,
        tenant_id=store.tenant_id,
        aggregate_type="order",
        aggregate_id=order.id,
        payload={"total": float(order.total), "payment_method": "pix"},
    )
    await db.commit()

    logger.info(
        "commerce_event",
        commerce_event="assisted_sale.created",
        store_id=str(store.id),
        tenant_id=str(store.tenant_id),
        order_id=str(order.id),
        total=str(order.total),
    )

    return {
        "data": {
            "event": "assisted_sale.created",
            "order_id": str(order.id),
            "order_number": order.order_number,
            "status": order.status,
            "total": float(order.total),
            "payment_method": "pix",
            "payment_status": payment.status,
            "pix_code": payment.pix_code or None,
            "pix_qr_code_url": payment.pix_qr_code_url or None,
            "payment_link": payment_link,
            "message": message,
            "whatsapp_url": _wa_me_url(body.customer.phone, message),
        }
    }
