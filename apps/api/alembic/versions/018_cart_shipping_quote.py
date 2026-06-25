"""Add freight quote fields to carts (shipping_days, shipping_service)

Revision ID: 018_cart_shipping_quote
Revises: 017_money_path_links
Create Date: 2026-06-21
"""
from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy import inspect

from alembic import op

revision: str = "018_cart_shipping_quote"
down_revision: str | None = "017_money_path_links"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def _columns(table_name: str) -> set[str]:
    return {column["name"] for column in inspect(op.get_bind()).get_columns(table_name)}


def upgrade() -> None:
    existing_columns = _columns("carts")
    if "shipping_days" not in existing_columns:
        op.add_column(
            "carts",
            sa.Column("shipping_days", sa.Integer(), nullable=False, server_default="0"),
        )
    if "shipping_service" not in existing_columns:
        op.add_column(
            "carts",
            sa.Column("shipping_service", sa.String(length=100), nullable=False, server_default=""),
        )


def downgrade() -> None:
    op.drop_column("carts", "shipping_service")
    op.drop_column("carts", "shipping_days")
