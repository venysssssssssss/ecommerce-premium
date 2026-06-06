"""Epic 8 — Performance DB indexes

Revision ID: 002_epic8_indexes
Revises: 001_initial
Create Date: 2026-06-03

Adds composite indexes for:
- orders (status, store_id)
- products (store_id, status)
- audit_logs (store_id, created_at)
"""
from typing import Sequence, Union

from alembic import op

# revision identifiers
revision: str = "002_epic8_indexes"
down_revision: Union[str, None] = "014_abandoned_cart_recovery"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # orders.status + store_id composite index
    op.create_index(
        "ix_orders_status_store",
        "orders",
        ["status", "store_id"],
    )

    # products.store_id + status composite index
    op.create_index(
        "ix_products_store_status",
        "products",
        ["store_id", "status"],
    )

    # audit_logs.store_id + created_at composite index (already has store_id index,
    # but adding composite for filtered queries by both columns)
    op.create_index(
        "ix_audit_logs_store_created",
        "audit_logs",
        ["store_id", "created_at"],
    )


def downgrade() -> None:
    op.drop_index("ix_audit_logs_store_created", table_name="audit_logs")
    op.drop_index("ix_products_store_status", table_name="products")
    op.drop_index("ix_orders_status_store", table_name="orders")
