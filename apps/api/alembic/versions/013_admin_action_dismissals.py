"""Add admin action dismissals table

Revision ID: 013_admin_action_dismissals
Revises: 012_customer_consents
Create Date: 2026-05-30
"""
from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy import inspect
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = "013_admin_action_dismissals"
down_revision: str | None = "012_customer_consents"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def _table_exists(table_name: str) -> bool:
    bind = op.get_bind()
    return inspect(bind).has_table(table_name)


def upgrade() -> None:
    if _table_exists("admin_action_dismissals"):
        return

    op.create_table(
        "admin_action_dismissals",
        sa.Column(
            "id",
            postgresql.UUID(as_uuid=True),
            primary_key=True,
            server_default=sa.text("uuid_generate_v4()"),
        ),
        sa.Column("store_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("stores.id"), nullable=False),
        sa.Column("action_id", sa.String(120), nullable=False),
        sa.Column("status", sa.String(40), nullable=False, server_default="dismissed"),
        sa.Column("dismissed_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.Column("created_by", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=True),
        sa.UniqueConstraint("store_id", "action_id", name="uq_admin_action_dismissal"),
    )
    op.create_index("ix_admin_action_dismissals_store_id", "admin_action_dismissals", ["store_id"])
    op.create_index("ix_admin_action_dismissals_action_id", "admin_action_dismissals", ["action_id"])
    op.create_index(
        "ix_admin_action_dismissal_store_status",
        "admin_action_dismissals",
        ["store_id", "status"],
    )


def downgrade() -> None:
    op.drop_index("ix_admin_action_dismissal_store_status", table_name="admin_action_dismissals")
    op.drop_index("ix_admin_action_dismissals_action_id", table_name="admin_action_dismissals")
    op.drop_index("ix_admin_action_dismissals_store_id", table_name="admin_action_dismissals")
    op.drop_table("admin_action_dismissals")
