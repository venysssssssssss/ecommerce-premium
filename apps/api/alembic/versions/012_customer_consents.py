"""Add customer consents table

Revision ID: 012_customer_consents
Revises: 011_message_templates
Create Date: 2026-05-30
"""
from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy import inspect
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = "012_customer_consents"
down_revision: str | None = "011_message_templates"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def _table_exists(table_name: str) -> bool:
    bind = op.get_bind()
    return inspect(bind).has_table(table_name)


def upgrade() -> None:
    if _table_exists("customer_consents"):
        return

    op.create_table(
        "customer_consents",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("uuid_generate_v4()")),
        sa.Column("store_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("stores.id"), nullable=False),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=True),
        sa.Column("email", sa.String(255), nullable=False, server_default=""),
        sa.Column("phone", sa.String(50), nullable=False, server_default=""),
        sa.Column("channel", sa.String(50), nullable=False, server_default="whatsapp"),
        sa.Column("opted_in", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("source", sa.String(100), nullable=False, server_default=""),
        sa.Column("ip_address", sa.String(100), nullable=False, server_default=""),
        sa.Column("request_id", sa.String(100), nullable=False, server_default=""),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
    )
    op.create_index("ix_customer_consents_store_id", "customer_consents", ["store_id"])
    op.create_index("ix_customer_consents_user_id", "customer_consents", ["user_id"])
    op.create_index("ix_customer_consents_email", "customer_consents", ["email"])
    op.create_index("ix_customer_consents_phone", "customer_consents", ["phone"])
    op.create_index("ix_customer_consents_channel", "customer_consents", ["channel"])
    op.create_index("ix_customer_consent_store_channel_user", "customer_consents", ["store_id", "channel", "user_id"])
    op.create_index("ix_customer_consent_store_channel_email", "customer_consents", ["store_id", "channel", "email"])


def downgrade() -> None:
    op.drop_index("ix_customer_consent_store_channel_email", table_name="customer_consents")
    op.drop_index("ix_customer_consent_store_channel_user", table_name="customer_consents")
    op.drop_index("ix_customer_consents_channel", table_name="customer_consents")
    op.drop_index("ix_customer_consents_phone", table_name="customer_consents")
    op.drop_index("ix_customer_consents_email", table_name="customer_consents")
    op.drop_index("ix_customer_consents_user_id", table_name="customer_consents")
    op.drop_index("ix_customer_consents_store_id", table_name="customer_consents")
    op.drop_table("customer_consents")
