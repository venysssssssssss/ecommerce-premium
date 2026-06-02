"""Add message templates table

Revision ID: 011_message_templates
Revises: 010_cart_share_tokens
Create Date: 2026-05-30
"""
from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy import inspect
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = "011_message_templates"
down_revision: str | None = "010_cart_share_tokens"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def _table_exists(table_name: str) -> bool:
    bind = op.get_bind()
    return inspect(bind).has_table(table_name)


def upgrade() -> None:
    if _table_exists("message_templates"):
        return

    op.create_table(
        "message_templates",
        sa.Column(
            "id",
            postgresql.UUID(as_uuid=True),
            primary_key=True,
            server_default=sa.text("uuid_generate_v4()"),
        ),
        sa.Column("store_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("stores.id"), nullable=False),
        sa.Column("key", sa.String(100), nullable=False),
        sa.Column("name", sa.String(255), nullable=False),
        sa.Column("body", sa.Text(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.UniqueConstraint("store_id", "key", name="uq_message_template_store_key"),
    )
    op.create_index("ix_message_templates_store_id", "message_templates", ["store_id"])
    op.create_index("ix_message_templates_key", "message_templates", ["key"])


def downgrade() -> None:
    op.drop_index("ix_message_templates_key", table_name="message_templates")
    op.drop_index("ix_message_templates_store_id", table_name="message_templates")
    op.drop_table("message_templates")
