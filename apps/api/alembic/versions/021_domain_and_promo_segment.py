"""Add store domain verification + promotion segment/region eligibility

Revision ID: 021_domain_and_promo_segment
Revises: 020_webhook_deliveries
Create Date: 2026-06-24
"""
from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy import inspect

from alembic import op

revision: str = "021_domain_and_promo_segment"
down_revision: str | None = "020_webhook_deliveries"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def _columns(table: str) -> set[str]:
    return {c["name"] for c in inspect(op.get_bind()).get_columns(table)}


def upgrade() -> None:
    store_cols = _columns("stores")
    if "domain_verified" not in store_cols:
        op.add_column(
            "stores",
            sa.Column("domain_verified", sa.Boolean(), nullable=False, server_default=sa.false()),
        )
    if "domain_verify_token" not in store_cols:
        op.add_column(
            "stores",
            sa.Column("domain_verify_token", sa.String(length=64), nullable=False, server_default=""),
        )

    promo_cols = _columns("promotions")
    if "eligible_segment" not in promo_cols:
        op.add_column(
            "promotions",
            sa.Column("eligible_segment", sa.String(length=50), nullable=False, server_default=""),
        )
    if "eligible_states" not in promo_cols:
        op.add_column(
            "promotions",
            sa.Column("eligible_states", sa.Text(), nullable=False, server_default=""),
        )


def downgrade() -> None:
    op.drop_column("promotions", "eligible_states")
    op.drop_column("promotions", "eligible_segment")
    op.drop_column("stores", "domain_verify_token")
    op.drop_column("stores", "domain_verified")
