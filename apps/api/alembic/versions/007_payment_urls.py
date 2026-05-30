"""Add boleto_url and redirect_url to order_payments

Revision ID: 007_payment_urls
Revises: 006_dynamic_rbac
Create Date: 2026-05-29
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "007_payment_urls"
down_revision: Union[str, None] = "006_dynamic_rbac"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "order_payments",
        sa.Column("boleto_url", sa.String(1000), nullable=False, server_default=""),
    )
    op.add_column(
        "order_payments",
        sa.Column("redirect_url", sa.String(1000), nullable=False, server_default=""),
    )


def downgrade() -> None:
    op.drop_column("order_payments", "redirect_url")
    op.drop_column("order_payments", "boleto_url")
