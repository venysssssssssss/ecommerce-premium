"""Add avatar_url column to users table

Revision ID: 022_user_avatar_url
Revises: 021_domain_and_promo_segment
Create Date: 2026-07-13
"""
from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy import inspect

from alembic import op

revision: str = "022_user_avatar_url"
down_revision: str | None = "021_domain_and_promo_segment"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def _columns(table: str) -> set[str]:
    return {c["name"] for c in inspect(op.get_bind()).get_columns(table)}


def upgrade() -> None:
    cols = _columns("users")
    if "avatar_url" not in cols:
        op.add_column("users", sa.Column("avatar_url", sa.String(length=500), nullable=True))


def downgrade() -> None:
    op.drop_column("users", "avatar_url")
