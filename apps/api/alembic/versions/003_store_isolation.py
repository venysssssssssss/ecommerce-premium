"""Add store_id to brands, categories, carts, audit_logs for tenant isolation

Revision ID: 003_store_isolation
Revises: 002_saas_checkout
Create Date: 2026-05-15
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "003_store_isolation"
down_revision: Union[str, None] = "002_saas_checkout"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Add role column to users
    op.add_column("users", sa.Column("role", sa.String(50), server_default="customer", nullable=False))
    op.add_column("users", sa.Column("phone", sa.String(20), default=""))
    op.add_column("users", sa.Column("email_verified_at", sa.DateTime(timezone=True), nullable=True))

    # Add store_id columns to tables missing them (all nullable for backfill)
    op.add_column("brands", sa.Column("store_id", postgresql.UUID(as_uuid=True),
                                      sa.ForeignKey("stores.id"), nullable=True))
    op.create_index("ix_brands_store", "brands", ["store_id"])

    op.add_column("categories", sa.Column("store_id", postgresql.UUID(as_uuid=True),
                                          sa.ForeignKey("stores.id"), nullable=True))
    op.create_index("ix_categories_store", "categories", ["store_id"])

    op.add_column("carts", sa.Column("store_id", postgresql.UUID(as_uuid=True),
                                     sa.ForeignKey("stores.id"), nullable=True))
    op.create_index("ix_carts_store", "carts", ["store_id"])

    op.add_column("audit_logs", sa.Column("store_id", postgresql.UUID(as_uuid=True),
                                          nullable=True))
    op.create_index("ix_audit_logs_store", "audit_logs", ["store_id"])


def downgrade() -> None:
    op.drop_index("ix_audit_logs_store")
    op.drop_column("audit_logs", "store_id")

    op.drop_index("ix_carts_store")
    op.drop_column("carts", "store_id")

    op.drop_index("ix_categories_store")
    op.drop_column("categories", "store_id")

    op.drop_index("ix_brands_store")
    op.drop_column("brands", "store_id")

    op.drop_column("users", "email_verified_at")
    op.drop_column("users", "phone")
    op.drop_column("users", "role")
