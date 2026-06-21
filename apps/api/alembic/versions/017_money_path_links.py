"""Link reservations to orders and payments to providers.

Revision ID: 017_money_path_links
Revises: e6d5b304aa35
"""


import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = "017_money_path_links"
down_revision: str | None = "e6d5b304aa35"
branch_labels: str | None = None
depends_on: str | None = None


def upgrade() -> None:
    op.add_column(
        "stock_reservations",
        sa.Column("order_id", postgresql.UUID(as_uuid=True), nullable=True),
    )
    op.create_foreign_key(
        "fk_stock_reservations_order_id_orders",
        "stock_reservations",
        "orders",
        ["order_id"],
        ["id"],
        ondelete="CASCADE",
    )
    op.create_index(
        "ix_stock_reservations_order_id", "stock_reservations", ["order_id"], unique=False
    )
    op.add_column(
        "order_payments",
        sa.Column("provider", sa.String(length=50), nullable=False, server_default="fake"),
    )
    op.create_index("ix_order_payments_provider", "order_payments", ["provider"], unique=False)


def downgrade() -> None:
    op.drop_index("ix_order_payments_provider", table_name="order_payments")
    op.drop_column("order_payments", "provider")
    op.drop_index("ix_stock_reservations_order_id", table_name="stock_reservations")
    op.drop_constraint(
        "fk_stock_reservations_order_id_orders", "stock_reservations", type_="foreignkey"
    )
    op.drop_column("stock_reservations", "order_id")
