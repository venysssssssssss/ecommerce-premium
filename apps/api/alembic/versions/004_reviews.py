"""Add product reviews table

Revision ID: 004_reviews
Revises: 003_store_isolation
Create Date: 2026-05-15
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "004_reviews"
down_revision: Union[str, None] = "003_store_isolation"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "reviews",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True,
                  server_default=sa.text("uuid_generate_v4()")),
        sa.Column("product_id", postgresql.UUID(as_uuid=True),
                  sa.ForeignKey("products.id"), index=True, nullable=False),
        sa.Column("user_id", postgresql.UUID(as_uuid=True),
                  sa.ForeignKey("users.id"), nullable=False),
        sa.Column("store_id", postgresql.UUID(as_uuid=True),
                  nullable=True, index=True),
        sa.Column("rating", sa.Integer, nullable=False),
        sa.Column("title", sa.String(255), default=""),
        sa.Column("comment", sa.Text, default=""),
        sa.Column("is_approved", sa.Boolean, default=False),
        sa.Column("created_at", sa.DateTime(timezone=True),
                  server_default=sa.text("now()")),
        sa.Column("updated_at", sa.DateTime(timezone=True),
                  server_default=sa.text("now()")),
        sa.UniqueConstraint("product_id", "user_id", name="uq_review_product_user"),
    )


def downgrade() -> None:
    op.drop_table("reviews")
