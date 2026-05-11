from __future__ import annotations

from decimal import Decimal
from typing import Any

from fastapi import APIRouter, Depends
from sqlalchemy import select, func, text
from sqlalchemy.ext.asyncio import AsyncSession

from apps.api.src.core.database import get_db
from apps.api.src.infrastructure.db.models import (
    InventoryLevel,
    Order,
    Product,
    Promotion,
)

router = APIRouter()


@router.get("/dashboard")
async def get_dashboard(db: AsyncSession = Depends(get_db)) -> dict[str, Any]:
    # Total orders
    total_orders = (await db.execute(
        select(func.count(Order.id)).select_from(Order)
    )).scalar() or 0

    # Revenue (paid + confirmed + delivered orders)
    revenue_result = await db.execute(
        select(func.coalesce(func.sum(Order.total), 0)).where(
            Order.status.in_(["paid", "confirmed", "picking", "ready_for_pickup",
                               "shipped", "out_for_delivery", "delivered"])
        )
    )
    gross_revenue = float((revenue_result.scalar() or Decimal("0")))

    # Average ticket
    avg_ticket = gross_revenue / total_orders if total_orders > 0 else 0

    # Pending orders
    pending = (await db.execute(
        select(func.count(Order.id)).select_from(Order).where(
            Order.status.in_(["pending_payment", "payment_under_review"])
        )
    )).scalar() or 0

    # Paid orders
    paid = (await db.execute(
        select(func.count(Order.id)).select_from(Order).where(Order.status == "paid")
    )).scalar() or 0

    # Canceled orders
    canceled = (await db.execute(
        select(func.count(Order.id)).select_from(Order).where(Order.status == "canceled")
    )).scalar() or 0

    # Total products
    total_products = (await db.execute(
        select(func.count(Product.id)).select_from(Product)
    )).scalar() or 0

    # Published products
    published = (await db.execute(
        select(func.count(Product.id)).select_from(Product).where(Product.status == "published")
    )).scalar() or 0

    # Low stock products
    low_stock = (await db.execute(
        select(func.count(InventoryLevel.id)).select_from(InventoryLevel).where(
            InventoryLevel.quantity - InventoryLevel.reserved_quantity
            <= InventoryLevel.low_stock_threshold
        )
    )).scalar() or 0

    # Active promotions
    active_promos = (await db.execute(
        select(func.count(Promotion.id)).select_from(Promotion).where(Promotion.is_active == True)
    )).scalar() or 0

    # Orders by status (last 30 days)
    from datetime import UTC, datetime, timedelta
    thirty_days_ago = datetime.now(UTC) - timedelta(days=30)
    status_counts_result = await db.execute(
        select(Order.status, func.count(Order.id))
        .where(Order.created_at >= thirty_days_ago)
        .group_by(Order.status)
    )
    orders_by_status = {row[0]: row[1] for row in status_counts_result.all()}

    # Recent orders
    recent_result = await db.execute(
        select(Order)
        .order_by(Order.created_at.desc())
        .limit(5)
    )
    recent_orders = [
        {
            "id": str(o.id),
            "order_number": o.order_number,
            "customer_name": o.customer_name,
            "status": o.status,
            "total": float(o.total),
            "created_at": o.created_at.isoformat(),
        }
        for o in recent_result.scalars().all()
    ]

    # Revenue by day (last 30 days) — raw SQL to avoid date_trunc param issues
    revenue_sql = text("""
        SELECT
            date_trunc('day', created_at)::text AS day,
            COALESCE(SUM(total), 0) AS revenue,
            COUNT(*) AS count
        FROM orders
        WHERE created_at >= :thirty_days_ago
          AND status IN ('paid', 'confirmed', 'delivered', 'shipped')
        GROUP BY date_trunc('day', created_at)
        ORDER BY date_trunc('day', created_at)
    """)
    revenue_result = await db.execute(revenue_sql, {"thirty_days_ago": thirty_days_ago})
    revenue_by_day = [
        {"date": row[0], "revenue": float(row[1]), "orders": row[2]}
        for row in revenue_result.all()
    ]

    # Order funnel (last 30 days)
    funnel_stages = [
        ("pending_payment", "Ag. Pagamento"),
        ("paid", "Pago"),
        ("confirmed", "Confirmado"),
        ("picking", "Separando"),
        ("shipped", "Enviado"),
        ("delivered", "Entregue"),
    ]
    funnel = []
    for stage, label in funnel_stages:
        count = (await db.execute(
            select(func.count(Order.id)).select_from(Order).where(
                Order.status == stage,
                Order.created_at >= thirty_days_ago,
            )
        )).scalar() or 0
        funnel.append({"stage": stage, "label": label, "count": count})

    return {
        "data": {
            "kpis": {
                "gross_revenue": round(gross_revenue, 2),
                "total_orders": total_orders,
                "average_ticket": round(avg_ticket, 2),
                "pending_orders": pending,
                "paid_orders": paid,
                "canceled_orders": canceled,
                "total_products": total_products,
                "published_products": published,
                "low_stock_products": low_stock,
                "active_promotions": active_promos,
            },
            "orders_by_status": orders_by_status,
            "revenue_by_day": revenue_by_day,
            "funnel": funnel,
            "recent_orders": recent_orders,
        }
    }
