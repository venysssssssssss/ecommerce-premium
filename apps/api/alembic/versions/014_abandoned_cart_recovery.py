"""Add abandoned cart recovery markers

Revision ID: 014_abandoned_cart_recovery
Revises: 013_admin_action_dismissals
Create Date: 2026-05-30
"""
from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "014_abandoned_cart_recovery"
down_revision: str | None = "013_admin_action_dismissals"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "carts",
        sa.Column("recovery_contacted_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.add_column(
        "carts",
        sa.Column("recovery_contact_count", sa.Integer(), nullable=False, server_default="0"),
    )
    op.create_index("ix_carts_recovery_contacted_at", "carts", ["recovery_contacted_at"])


def downgrade() -> None:
    op.drop_index("ix_carts_recovery_contacted_at", table_name="carts")
    op.drop_column("carts", "recovery_contact_count")
    op.drop_column("carts", "recovery_contacted_at")
