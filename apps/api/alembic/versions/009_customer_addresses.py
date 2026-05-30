"""Add customer_addresses table

Revision ID: 009_customer_addr
Revises: 008_custom_design
Create Date: 2026-05-29
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "009_customer_addr"
down_revision: Union[str, None] = "008_custom_design"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "customer_addresses",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True,
                  server_default=sa.text("uuid_generate_v4()")),
        sa.Column("user_id", postgresql.UUID(as_uuid=True),
                  sa.ForeignKey("users.id"), index=True, nullable=False),
        sa.Column("label", sa.String(100), server_default=""),
        sa.Column("recipient_name", sa.String(255), server_default=""),
        sa.Column("recipient_phone", sa.String(20), server_default=""),
        sa.Column("zip_code", sa.String(20), server_default=""),
        sa.Column("street", sa.String(255), server_default=""),
        sa.Column("number", sa.String(20), server_default=""),
        sa.Column("complement", sa.String(255), server_default=""),
        sa.Column("neighborhood", sa.String(255), server_default=""),
        sa.Column("city", sa.String(255), server_default=""),
        sa.Column("state", sa.String(2), server_default=""),
        sa.Column("is_default", sa.Boolean, server_default=sa.text("false")),
        sa.Column("created_at", sa.DateTime(timezone=True),
                  server_default=sa.text("now()")),
    )


def downgrade() -> None:
    op.drop_table("customer_addresses")
