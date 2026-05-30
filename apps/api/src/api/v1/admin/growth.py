from __future__ import annotations

from datetime import UTC, datetime, timedelta
from typing import Any, Literal
from uuid import uuid4

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy import distinct, exists, func, select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.ext.asyncio import AsyncSession

from apps.api.src.api.v1.dependencies.auth import require_auth, require_permission, require_store
from apps.api.src.core.database import get_db
from apps.api.src.infrastructure.db.models import (
    AdminActionDismissal,
    Cart,
    CartItem,
    InventoryLevel,
    Order,
    OrderItem,
    Product,
    ProductVariant,
    Review,
    Store,
    User,
)

router = APIRouter(dependencies=[Depends(require_auth)])

PAID_STATUSES = ("paid", "confirmed", "picking", "ready_for_pickup", "shipped", "delivered")
OPEN_SHIPMENT_STATUSES = ("paid", "confirmed", "picking")
SEVERITY_ORDER = {"urgent": 0, "opportunity": 1, "info": 2}


class DismissActionBody(BaseModel):
    status: Literal["dismissed", "completed"] = "dismissed"


def _action(
    *,
    action_id: str,
    title: str,
    impact: str,
    reason: str,
    severity: Literal["urgent", "opportunity", "info"],
    cta_label: str,
    cta_href: str,
    count: int,
) -> dict[str, Any]:
    return {
        "id": action_id,
        "title": title,
        "impact": impact,
        "reason": reason,
        "severity": severity,
        "count": count,
        "cta": {"label": cta_label, "href": cta_href},
    }


async def _dismissed_action_ids(db: AsyncSession, store: Store) -> set[str]:
    result = await db.execute(
        select(AdminActionDismissal.action_id).where(
            AdminActionDismissal.store_id == store.id,
            AdminActionDismissal.status.in_(["dismissed", "completed"]),
        )
    )
    return set(result.scalars().all())


async def _paid_awaiting_shipment(db: AsyncSession, store: Store) -> dict[str, Any] | None:
    count = (
        await db.execute(
            select(func.count(Order.id)).where(
                Order.store_id == store.id,
                Order.status.in_(OPEN_SHIPMENT_STATUSES),
            )
        )
    ).scalar() or 0
    if count <= 0:
        return None
    return _action(
        action_id="paid-awaiting-shipment",
        title=(
            f"{count} pedido{'s' if count != 1 else ''} "
            f"pago{'s' if count != 1 else ''} aguardando envio"
        ),
        impact="Evita atraso e aumenta confiança do cliente.",
        reason="Há pedidos pagos que ainda não chegaram a envio/retirada.",
        severity="urgent",
        cta_label="Ver pedidos",
        cta_href="/pedidos?status=paid",
        count=int(count),
    )


async def _pending_reviews(db: AsyncSession, store: Store) -> dict[str, Any] | None:
    count = (
        await db.execute(
            select(func.count(Review.id)).where(
                Review.store_id == store.id,
                Review.is_approved.is_(False),
            )
        )
    ).scalar() or 0
    if count <= 0:
        return None
    return _action(
        action_id="pending-reviews",
        title=(
            f"{count} review{'s' if count != 1 else ''} "
            f"pendente{'s' if count != 1 else ''} — responder agora"
        ),
        impact="Reviews respondidos aumentam confiança na vitrine.",
        reason="Existem avaliações aguardando moderação/resposta.",
        severity="urgent",
        cta_label="Responder reviews",
        cta_href="/reviews",
        count=int(count),
    )


async def _stagnant_stock(db: AsyncSession, store: Store) -> dict[str, Any] | None:
    cutoff = datetime.now(UTC) - timedelta(days=30)
    recent_sale_exists = (
        select(OrderItem.id)
        .join(Order, Order.id == OrderItem.order_id)
        .where(
            OrderItem.variant_id == ProductVariant.id,
            Order.store_id == store.id,
            Order.status.in_(PAID_STATUSES),
            Order.created_at >= cutoff,
        )
        .exists()
    )
    count = (
        await db.execute(
            select(func.count(distinct(Product.id)))
            .join(ProductVariant, ProductVariant.product_id == Product.id)
            .join(InventoryLevel, InventoryLevel.variant_id == ProductVariant.id)
            .where(
                Product.store_id == store.id,
                Product.status == "published",
                InventoryLevel.quantity - InventoryLevel.reserved_quantity > 0,
                ~recent_sale_exists,
            )
        )
    ).scalar() or 0
    if count <= 0:
        return None
    return _action(
        action_id="stagnant-stock",
        title=f"{count} produto{'s' if count != 1 else ''} com estoque parado — criar promoção Pix",
        impact="Liquida estoque sem mexer em marketplace.",
        reason="Produtos publicados com estoque não venderam nos últimos 30 dias.",
        severity="opportunity",
        cta_label="Criar promoção",
        cta_href="/promocoes?tipo=flash_pix",
        count=int(count),
    )


async def _abandoned_carts(db: AsyncSession, store: Store) -> dict[str, Any] | None:
    cutoff = datetime.now(UTC) - timedelta(minutes=30)
    count = (
        await db.execute(
            select(func.count(distinct(Cart.id))).where(
                Cart.store_id == store.id,
                Cart.updated_at < cutoff,
                exists().where(CartItem.cart_id == Cart.id),
            )
        )
    ).scalar() or 0
    if count <= 0:
        return None
    return _action(
        action_id="abandoned-carts",
        title=(
            f"{count} carrinho{'s' if count != 1 else ''} "
            f"abandonado{'s' if count != 1 else ''} — chamar no WhatsApp"
        ),
        impact="Recupera intenção de compra já demonstrada.",
        reason="Carrinhos com itens ficaram sem atualização por mais de 30 minutos.",
        severity="opportunity",
        cta_label="Ver clientes",
        cta_href="/carrinhos/abandonados",
        count=int(count),
    )


async def _champion_product(db: AsyncSession, store: Store) -> dict[str, Any] | None:
    cutoff = datetime.now(UTC) - timedelta(days=30)
    result = await db.execute(
        select(Product.id, Product.name, func.sum(OrderItem.quantity).label("units"))
        .join(ProductVariant, ProductVariant.product_id == Product.id)
        .join(OrderItem, OrderItem.variant_id == ProductVariant.id)
        .join(Order, Order.id == OrderItem.order_id)
        .where(
            Product.store_id == store.id,
            Order.store_id == store.id,
            Order.status.in_(PAID_STATUSES),
            Order.created_at >= cutoff,
        )
        .group_by(Product.id, Product.name)
        .order_by(func.sum(OrderItem.quantity).desc())
        .limit(1)
    )
    row = result.first()
    if not row or int(row.units or 0) <= 0:
        return None
    return _action(
        action_id="champion-product",
        title="Produto campeão — destacar na home",
        impact=f"{row.name} vendeu {int(row.units)} unidade(s) nos últimos 30 dias.",
        reason="Um produto está performando melhor que os demais no período recente.",
        severity="info",
        cta_label="Ver produto",
        cta_href=f"/produtos/{row.id}",
        count=int(row.units),
    )


async def _inactive_customers(db: AsyncSession, store: Store) -> dict[str, Any] | None:
    cutoff = datetime.now(UTC) - timedelta(days=30)
    customer_last_order = (
        select(
            Order.customer_email.label("email"),
            func.max(Order.created_at).label("last_order_at"),
        )
        .where(Order.store_id == store.id, Order.customer_email != "")
        .group_by(Order.customer_email)
        .subquery()
    )
    count = (
        await db.execute(
            select(func.count()).select_from(customer_last_order).where(
                customer_last_order.c.last_order_at < cutoff
            )
        )
    ).scalar() or 0
    if count <= 0:
        return None
    return _action(
        action_id="inactive-customers-30d",
        title=(
            f"{count} cliente{'s' if count != 1 else ''} "
            f"sumido{'s' if count != 1 else ''} há 30 dias — enviar cupom"
        ),
        impact="Reativa compradores que já conhecem a loja.",
        reason="Clientes com histórico de compra não compram há mais de 30 dias.",
        severity="opportunity",
        cta_label="Ver clientes",
        cta_href="/clientes?segment=inactive_30",
        count=int(count),
    )


@router.get("/growth/actions", dependencies=[Depends(require_permission("view_dashboard"))])
async def list_growth_actions(
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    dismissed = await _dismissed_action_ids(db, store)
    candidates = [
        await _paid_awaiting_shipment(db, store),
        await _pending_reviews(db, store),
        await _stagnant_stock(db, store),
        await _abandoned_carts(db, store),
        await _champion_product(db, store),
        await _inactive_customers(db, store),
    ]
    actions = [action for action in candidates if action and action["id"] not in dismissed]
    actions.sort(key=lambda action: (SEVERITY_ORDER[action["severity"]], action["id"]))
    return {"data": actions[:7]}


@router.patch(
    "/growth/actions/{action_id}/dismiss",
    dependencies=[Depends(require_permission("view_dashboard"))],
)
async def dismiss_growth_action(
    action_id: str,
    body: DismissActionBody,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
    current_user: User = Depends(require_auth),
) -> dict[str, Any]:
    stmt = (
        pg_insert(AdminActionDismissal)
        .values(
            id=uuid4(),
            store_id=store.id,
            action_id=action_id,
            status=body.status,
            dismissed_at=datetime.now(UTC),
            created_by=current_user.id,
        )
        .on_conflict_do_update(
            constraint="uq_admin_action_dismissal",
            set_={
                "status": body.status,
                "dismissed_at": datetime.now(UTC),
                "created_by": current_user.id,
            },
        )
    )
    await db.execute(stmt)
    await db.commit()
    return {"data": {"action_id": action_id, "status": body.status}}
