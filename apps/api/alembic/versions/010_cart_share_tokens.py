"""Add cart share tokens table

Revision ID: 010_cart_share_tokens
Revises: 009_customer_addr
Create Date: 2026-05-30
"""
from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy import inspect
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = "010_cart_share_tokens"
down_revision: str | None = "009_customer_addr"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def _table_exists(table_name: str) -> bool:
    bind = op.get_bind()
    return inspect(bind).has_table(table_name)


def upgrade() -> None:
    if _table_exists("cart_share_tokens"):
        return

    op.create_table(
        "cart_share_tokens",
        sa.Column(
            "id",
            postgresql.UUID(as_uuid=True),
            primary_key=True,
            server_default=sa.text("uuid_generate_v4()"),
        ),
        sa.Column("store_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("stores.id"), nullable=False),
        sa.Column("cart_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("carts.id"), nullable=False),
        sa.Column("token", sa.String(96), nullable=False),
        sa.Column("source", sa.String(50), nullable=False, server_default="whatsapp"),
        sa.Column("snapshot", sa.Text(), nullable=False, server_default="{}"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("used_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index("ix_cart_share_tokens_store_id", "cart_share_tokens", ["store_id"])
    op.create_index("ix_cart_share_tokens_cart_id", "cart_share_tokens", ["cart_id"])
    op.create_index("ix_cart_share_tokens_token", "cart_share_tokens", ["token"], unique=True)
    op.create_index("ix_cart_share_tokens_source", "cart_share_tokens", ["source"])
    op.create_index("ix_cart_share_tokens_expires_at", "cart_share_tokens", ["expires_at"])
    op.create_index("ix_cart_share_store_token", "cart_share_tokens", ["store_id", "token"])
    op.create_index("ix_cart_share_store_expires", "cart_share_tokens", ["store_id", "expires_at"])


def downgrade() -> None:
    op.drop_index("ix_cart_share_store_expires", table_name="cart_share_tokens")
    op.drop_index("ix_cart_share_store_token", table_name="cart_share_tokens")
    op.drop_index("ix_cart_share_tokens_expires_at", table_name="cart_share_tokens")
    op.drop_index("ix_cart_share_tokens_source", table_name="cart_share_tokens")
    op.drop_index("ix_cart_share_tokens_token", table_name="cart_share_tokens")
    op.drop_index("ix_cart_share_tokens_cart_id", table_name="cart_share_tokens")
    op.drop_index("ix_cart_share_tokens_store_id", table_name="cart_share_tokens")
    op.drop_table("cart_share_tokens")
