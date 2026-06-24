from __future__ import annotations

from datetime import UTC, date, datetime, timedelta
from decimal import Decimal
from typing import Any

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, select, text
from sqlalchemy.ext.asyncio import AsyncSession

from apps.api.src.api.v1.dependencies.auth import require_auth, require_permission, require_store
from apps.api.src.core.database import get_db
from apps.api.src.infrastructure.cache.admin_cache import admin_cache
from apps.api.src.infrastructure.db.models import (
    InventoryLevel,
    Order,
    Product,
    ProductVariant,
    Promotion,
    Store,
)

router = APIRouter(dependencies=[Depends(require_auth)])

PAID_STATUSES = (
    "paid",
    "confirmed",
    "picking",
    "ready_for_pickup",
    "shipped",
    "out_for_delivery",
    "delivered",
)
DEFAULT_DASHBOARD_PERIOD_DAYS = 30


def _dashboard_date_range(start_date: date, end_date: date) -> list[date]:
    total_days = (end_date - start_date).days
    return [start_date + timedelta(days=offset) for offset in range(total_days + 1)]


def _resolve_dashboard_window(
    period: str,
    start_date: date | None,
    end_date: date | None,
) -> tuple[date, date, date, date]:
    today = datetime.now(UTC).date()

    if period == "custom" and start_date and end_date:
        current_start, current_end = start_date, end_date
    elif period == "1":
        current_start = current_end = today
    else:
        try:
            days = max(int(period), 1)
        except (TypeError, ValueError):
            days = DEFAULT_DASHBOARD_PERIOD_DAYS
        current_end = today
        current_start = today - timedelta(days=days - 1)

    if current_start > current_end:
        current_start, current_end = current_end, current_start

    span_days = (current_end - current_start).days
    previous_end = current_start - timedelta(days=1)
    previous_start = previous_end - timedelta(days=span_days)
    return current_start, current_end, previous_start, previous_end


def _window_bounds(start_date: date, end_date: date) -> tuple[datetime, datetime]:
    start_dt = datetime.combine(start_date, datetime.min.time(), tzinfo=UTC)
    end_dt = datetime.combine(end_date + timedelta(days=1), datetime.min.time(), tzinfo=UTC)
    return start_dt, end_dt


async def _fetch_daily_revenue(
    db: AsyncSession,
    store_id,
    start_date: date,
    end_date: date,
) -> dict[date, tuple[float, int]]:
    start_dt, end_dt = _window_bounds(start_date, end_date)
    sql = text("""
        SELECT
            date_trunc('day', created_at)::date AS day,
            COALESCE(SUM(total), 0) AS revenue,
            COUNT(*) AS orders
        FROM orders
        WHERE store_id = :store_id
          AND created_at >= :start_dt
          AND created_at < :end_dt
          AND status IN (
              'paid', 'confirmed', 'picking', 'ready_for_pickup',
              'shipped', 'out_for_delivery', 'delivered'
          )
        GROUP BY date_trunc('day', created_at)::date
        ORDER BY date_trunc('day', created_at)::date
    """)
    result = await db.execute(
        sql,
        {"store_id": store_id, "start_dt": start_dt, "end_dt": end_dt},
    )
    return {row[0]: (float(row[1]), int(row[2])) for row in result.all()}


def _build_revenue_series(
    start_date: date,
    end_date: date,
    totals: dict[date, tuple[float, int]],
    *,
    align_to_current_window: bool = False,
    offset_days: int = 0,
) -> list[dict[str, Any]]:
    series = []
    for current_day in _dashboard_date_range(start_date, end_date):
        source_day = (
            current_day - timedelta(days=offset_days)
            if align_to_current_window
            else current_day
        )
        revenue, orders = totals.get(source_day, (0.0, 0))
        series.append(
            {
                "date": current_day.isoformat(),
                "revenue": round(revenue, 2),
                "orders": orders,
            },
        )
    return series


@router.get("/dashboard", dependencies=[Depends(require_permission("view_dashboard"))])
async def get_dashboard(
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
    period: str = Query("30"),
    start_date: date | None = Query(None),
    end_date: date | None = Query(None),
) -> dict[str, Any]:
    # Try Redis cache first (30s TTL)
    current_start, current_end, previous_start, previous_end = _resolve_dashboard_window(
        period,
        start_date,
        end_date,
    )
    dashboard_scope = f"{period}:{current_start.isoformat()}:{current_end.isoformat()}"
    cached = await admin_cache.get_dashboard(str(store.id), dashboard_scope)
    if cached is not None:
        return cached

    current_start_dt, current_end_dt = _window_bounds(current_start, current_end)
    previous_offset_days = (current_end - current_start).days + 1

    async def kpi_queries() -> dict:
        q_total_orders = (
            select(func.count(Order.id)).select_from(Order).where(
                Order.store_id == store.id,
                Order.created_at >= current_start_dt,
                Order.created_at < current_end_dt,
            )
        )
        q_revenue = select(func.coalesce(func.sum(Order.total), 0)).where(
            Order.store_id == store.id,
            Order.status.in_(
                [
                    "paid",
                    "confirmed",
                    "picking",
                    "ready_for_pickup",
                    "shipped",
                    "out_for_delivery",
                    "delivered",
                ]
            ),
            Order.created_at >= current_start_dt,
            Order.created_at < current_end_dt,
        )
        q_pending = (
            select(func.count(Order.id))
            .select_from(Order)
            .where(
                Order.store_id == store.id,
                Order.status.in_(["pending_payment", "payment_under_review"]),
                Order.created_at >= current_start_dt,
                Order.created_at < current_end_dt,
            )
        )
        q_paid = (
            select(func.count(Order.id))
            .select_from(Order)
            .where(
                Order.store_id == store.id,
                Order.status == "paid",
                Order.created_at >= current_start_dt,
                Order.created_at < current_end_dt,
            )
        )
        q_canceled = (
            select(func.count(Order.id))
            .select_from(Order)
            .where(
                Order.store_id == store.id,
                Order.status == "canceled",
                Order.created_at >= current_start_dt,
                Order.created_at < current_end_dt,
            )
        )
        q_total_products = (
            select(func.count(Product.id)).select_from(Product).where(Product.store_id == store.id)
        )
        q_published = (
            select(func.count(Product.id))
            .select_from(Product)
            .where(Product.store_id == store.id, Product.status == "published")
        )
        q_low_stock = (
            select(func.count(InventoryLevel.id))
            .select_from(InventoryLevel)
            .join(InventoryLevel.variant)
            .join(ProductVariant.product)
            .where(
                Product.store_id == store.id,
                InventoryLevel.quantity - InventoryLevel.reserved_quantity
                <= InventoryLevel.low_stock_threshold,
            )
        )
        q_active_promos = (
            select(func.count(Promotion.id))
            .select_from(Promotion)
            .where(Promotion.store_id == store.id, Promotion.is_active.is_(True))
        )

        results = [
            await db.execute(q_total_orders),
            await db.execute(q_revenue),
            await db.execute(q_pending),
            await db.execute(q_paid),
            await db.execute(q_canceled),
            await db.execute(q_total_products),
            await db.execute(q_published),
            await db.execute(q_low_stock),
            await db.execute(q_active_promos),
        ]
        return {
            "total_orders": results[0].scalar() or 0,  # type: ignore[union-attr,attr-defined]
            "gross_revenue": float(results[1].scalar() or Decimal("0")),  # type: ignore[union-attr,attr-defined]
            "pending_orders": results[2].scalar() or 0,  # type: ignore[union-attr,attr-defined]
            "paid_orders": results[3].scalar() or 0,  # type: ignore[union-attr,attr-defined]
            "canceled_orders": results[4].scalar() or 0,  # type: ignore[union-attr,attr-defined]
            "total_products": results[5].scalar() or 0,  # type: ignore[union-attr,attr-defined]
            "published_products": results[6].scalar() or 0,  # type: ignore[union-attr,attr-defined]
            "low_stock_products": results[7].scalar() or 0,  # type: ignore[union-attr,attr-defined]
            "active_promotions": results[8].scalar() or 0,  # type: ignore[union-attr,attr-defined]
        }

    async def status_counts() -> dict:
        result = await db.execute(
            select(Order.status, func.count(Order.id))
            .where(
                Order.store_id == store.id,
                Order.created_at >= current_start_dt,
                Order.created_at < current_end_dt,
            )
            .group_by(Order.status)
        )
        return {row[0]: row[1] for row in result.all()}

    async def recent_orders() -> list:
        result = await db.execute(
            select(Order)
            .where(
                Order.store_id == store.id,
                Order.created_at >= current_start_dt,
                Order.created_at < current_end_dt,
            )
            .order_by(Order.created_at.desc())
            .limit(5)
        )
        return [
            {
                "id": str(o.id),
                "order_number": o.order_number,
                "customer_name": o.customer_name,
                "status": o.status,
                "total": float(o.total),
                "created_at": o.created_at.isoformat(),
            }
            for o in result.scalars().all()
        ]

    async def funnel() -> list:
        # Batch: single query grouped by status instead of N sequential queries
        stages = [
            "pending_payment",
            "paid",
            "confirmed",
            "picking",
            "shipped",
            "delivered",
        ]
        labels = {
            "pending_payment": "Ag. Pagamento",
            "paid": "Pago",
            "confirmed": "Confirmado",
            "picking": "Separando",
            "shipped": "Enviado",
            "delivered": "Entregue",
        }
        result = await db.execute(
            select(Order.status, func.count(Order.id))
            .where(
                Order.store_id == store.id,
                Order.status.in_(stages),
                Order.created_at >= current_start_dt,
                Order.created_at < current_end_dt,
            )
            .group_by(Order.status)
        )
        counts = {row[0]: row[1] for row in result.all()}
        return [{"stage": s, "label": labels.get(s, s), "count": counts.get(s, 0)} for s in stages]

    async def top_products() -> list:
        sql = text("""
            SELECT
                oi.product_name AS name,
                SUM(oi.quantity) AS units,
                SUM(oi.total_price) AS revenue
            FROM order_items oi
            JOIN orders o ON o.id = oi.order_id
            WHERE o.store_id = :store_id
              AND o.created_at >= :start_dt
              AND o.created_at < :end_dt
              AND o.status IN (
                  'paid', 'confirmed', 'picking', 'ready_for_pickup',
                  'shipped', 'out_for_delivery', 'delivered'
              )
            GROUP BY oi.product_name
            ORDER BY revenue DESC
            LIMIT 8
        """)
        result = await db.execute(
            sql,
            {"start_dt": current_start_dt, "end_dt": current_end_dt, "store_id": store.id},
        )
        return [
            {
                "name": row[0],
                "quantity": int(row[1]),
                "units": int(row[1]),
                "revenue": float(row[2]),
            }
            for row in result.all()
        ]

    # Run all 6 groups sequentially to avoid concurrent AsyncSession usage
    kpis = await kpi_queries()
    status = await status_counts()
    recent = await recent_orders()
    current_revenue_map = await _fetch_daily_revenue(db, store.id, current_start, current_end)
    previous_revenue_map = await _fetch_daily_revenue(db, store.id, previous_start, previous_end)
    revenue = _build_revenue_series(current_start, current_end, current_revenue_map)
    prev_revenue = _build_revenue_series(
        current_start,
        current_end,
        previous_revenue_map,
        align_to_current_window=True,
        offset_days=previous_offset_days,
    )
    fun = await funnel()
    tops = await top_products()

    avg_ticket = kpis["gross_revenue"] / kpis["total_orders"] if kpis["total_orders"] > 0 else 0

    best_hour = None
    if status.get("paid", 0) or revenue:
        hour_rows = await db.execute(
            select(func.extract("hour", Order.created_at).label("hour"), func.count(Order.id))
            .where(
                Order.store_id == store.id,
                Order.created_at >= current_start_dt,
                Order.created_at < current_end_dt,
                Order.status.in_(PAID_STATUSES),
            )
            .group_by(func.extract("hour", Order.created_at))
            .order_by(func.count(Order.id).desc())
            .limit(1)
        )
        best = hour_rows.first()
        if best:
            best_hour = {"hour": int(best[0]), "orders": int(best[1])}

    insights = []
    if kpis["low_stock_products"] > 0:
        insights.append({
            "id": "low-stock",
            "title": "Repor itens de maior giro",
            "body": f"{kpis['low_stock_products']} produto(s) estão no limite de estoque.",
            "tone": "urgent",
        })
    if tops:
        leader = tops[0]
        insights.append({
            "id": "abc-leader",
            "title": "Curva ABC: proteger campeão",
            "body": (
                f"{leader['name']} lidera receita no período. Priorize estoque e destaque na home."
            ),
            "tone": "opportunity",
        })
    if best_hour:
        insights.append({
            "id": "best-hour",
            "title": "Melhor janela comercial",
            "body": (
                f"Maior tração às {best_hour['hour']:02d}h. "
                "Programe campanha Pix perto desse horário."
            ),
            "tone": "info",
        })
    if kpis["pending_orders"] > 0:
        insights.append({
            "id": "pending-orders",
            "title": "Converter pedidos pendentes",
            "body": f"{kpis['pending_orders']} pedido(s) aguardam pagamento ou revisão.",
            "tone": "urgent",
        })

    result = {
        "data": {
            "kpis": {
                "gross_revenue": round(kpis["gross_revenue"], 2),
                "total_orders": kpis["total_orders"],
                "average_ticket": round(avg_ticket, 2),
                "pending_orders": kpis["pending_orders"],
                "paid_orders": kpis["paid_orders"],
                "canceled_orders": kpis["canceled_orders"],
                "total_products": kpis["total_products"],
                "published_products": kpis["published_products"],
                "low_stock_products": kpis["low_stock_products"],
                "active_promotions": kpis["active_promotions"],
            },
            "orders_by_status": status,
            "revenue_by_day": revenue,
            "prev_revenue_by_day": prev_revenue,
            "funnel": fun,
            "top_products": tops,
            "recent_orders": recent,
            "insights": insights[:4],
        }
    }

    # Cache for 30s (Redis) — non-blocking if Redis is down
    await admin_cache.set_dashboard(str(store.id), result, dashboard_scope)
    return result
