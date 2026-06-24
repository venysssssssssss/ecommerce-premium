"""Add order_returns (RMA) table

Revision ID: 019_order_returns
Revises: 018_cart_shipping_quote
Create Date: 2026-06-23
"""
from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy import inspect
from sqlalchemy.dialects.postgresql import UUID

from alembic import op

revision: str = "019_order_returns"
down_revision: str | None = "018_cart_shipping_quote"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    if "order_returns" in inspect(op.get_bind()).get_table_names():
        return
    op.create_table(
        "order_returns",
        sa.Column("id", UUID(as_uuid=True), primary_key=True),
        sa.Column("order_id", UUID(as_uuid=True), sa.ForeignKey("orders.id"), nullable=False),
        sa.Column("store_id", UUID(as_uuid=True), nullable=True),
        sa.Column("status", sa.String(length=30), nullable=False, server_default="requested"),
        sa.Column("reason", sa.Text(), nullable=False, server_default=""),
        sa.Column("items", sa.Text(), nullable=False, server_default=""),
        sa.Column("refund_amount", sa.Numeric(10, 2), nullable=False, server_default="0"),
        sa.Column("refund_status", sa.String(length=30), nullable=False, server_default="pending"),
        sa.Column("tracking_code", sa.String(length=100), nullable=False, server_default=""),
        sa.Column("label_url", sa.String(length=1000), nullable=False, server_default=""),
        sa.Column("note", sa.Text(), nullable=False, server_default=""),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("resolved_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index("ix_order_returns_order_id", "order_returns", ["order_id"])
    op.create_index("ix_order_returns_store_id", "order_returns", ["store_id"])
    op.create_index("ix_order_returns_status", "order_returns", ["status"])
    op.create_index("ix_order_returns_created_at", "order_returns", ["created_at"])


def downgrade() -> None:
    op.drop_table("order_returns")
