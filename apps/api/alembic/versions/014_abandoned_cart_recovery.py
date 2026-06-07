"""Add abandoned cart recovery markers

Revision ID: 014_abandoned_cart_recovery
Revises: 013_admin_action_dismissals
Create Date: 2026-05-30
"""
from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy import inspect

from alembic import op

revision: str = "014_abandoned_cart_recovery"
down_revision: str | None = "013_admin_action_dismissals"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def _columns(table_name: str) -> set[str]:
    return {column["name"] for column in inspect(op.get_bind()).get_columns(table_name)}


def _indexes(table_name: str) -> set[str]:
    return {index["name"] for index in inspect(op.get_bind()).get_indexes(table_name)}


def upgrade() -> None:
    existing_columns = _columns("carts")
    if "recovery_contacted_at" not in existing_columns:
        op.add_column(
            "carts",
            sa.Column("recovery_contacted_at", sa.DateTime(timezone=True), nullable=True),
        )
    if "recovery_contact_count" not in existing_columns:
        op.add_column(
            "carts",
            sa.Column("recovery_contact_count", sa.Integer(), nullable=False, server_default="0"),
        )
    if "ix_carts_recovery_contacted_at" not in _indexes("carts"):
        op.create_index("ix_carts_recovery_contacted_at", "carts", ["recovery_contacted_at"])


def downgrade() -> None:
    op.drop_index("ix_carts_recovery_contacted_at", table_name="carts")
    op.drop_column("carts", "recovery_contact_count")
    op.drop_column("carts", "recovery_contacted_at")
