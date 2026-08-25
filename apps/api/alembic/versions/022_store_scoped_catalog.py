"""Split platform admin and enforce store-scoped catalog uniqueness.

Revision ID: 022_store_scoped_catalog
Revises: 021_domain_and_promo_segment
Create Date: 2026-07-04
"""

from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy import inspect, text
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = "022_store_scoped_catalog"
down_revision: str | None = "021_domain_and_promo_segment"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def _columns(table: str) -> set[str]:
    return {column["name"] for column in inspect(op.get_bind()).get_columns(table)}


def _unique_names(table: str) -> set[str]:
    return {
        constraint["name"] for constraint in inspect(op.get_bind()).get_unique_constraints(table)
    }


def _foreign_key_names(table: str) -> set[str]:
    return {constraint["name"] for constraint in inspect(op.get_bind()).get_foreign_keys(table)}


def _index_names(table: str) -> set[str]:
    return {index["name"] for index in inspect(op.get_bind()).get_indexes(table)}


def _drop_unique_on(table: str, columns: list[str]) -> None:
    for constraint in inspect(op.get_bind()).get_unique_constraints(table):
        if constraint.get("column_names") == columns:
            op.drop_constraint(constraint["name"], table, type_="unique")
    # unique=True on an indexed column materializes as a UNIQUE INDEX (ix_*),
    # not a constraint — replace it with a plain index so lookups stay fast.
    for index in inspect(op.get_bind()).get_indexes(table):
        if index.get("column_names") == columns and index.get("unique"):
            op.drop_index(index["name"], table_name=table)
            op.create_index(index["name"], table, columns, unique=False)


def _create_unique(table: str, name: str, columns: list[str]) -> None:
    if name not in _unique_names(table):
        op.create_unique_constraint(name, table, columns)


def _create_index(table: str, name: str, columns: list[str]) -> None:
    if name not in _index_names(table):
        op.create_index(name, table, columns, unique=False)


def _create_fk(table: str, name: str, source: list[str], target: str = "stores") -> None:
    if name not in _foreign_key_names(table):
        op.create_foreign_key(name, table, target, source, ["id"])


def _backfill_store_id(table: str) -> None:
    op.execute(
        text(
            f"""
            UPDATE {table}
               SET store_id = (SELECT id FROM stores ORDER BY created_at, id LIMIT 1)
             WHERE store_id IS NULL
            """
        )
    )


def upgrade() -> None:
    if "is_platform_admin" not in _columns("users"):
        op.add_column(
            "users",
            sa.Column("is_platform_admin", sa.Boolean(), nullable=False, server_default=sa.false()),
        )
    op.execute(
        text(
            """
            UPDATE users
               SET is_platform_admin = CASE WHEN email = 'admin@fastshopping.com.br' THEN true ELSE false END
            """
        )
    )

    if "store_id" not in _columns("product_variants"):
        op.add_column(
            "product_variants",
            sa.Column("store_id", postgresql.UUID(as_uuid=True), nullable=True),
        )
    _create_index("products", "ix_products_store_id", ["store_id"])
    _create_index("product_variants", "ix_product_variants_store_id", ["store_id"])
    _create_index("stock_locations", "ix_stock_locations_store_id", ["store_id"])

    _backfill_store_id("brands")
    _backfill_store_id("categories")
    _backfill_store_id("products")
    _backfill_store_id("stock_locations")
    op.execute(
        text(
            """
            UPDATE product_variants AS variant
               SET store_id = product.store_id
              FROM products AS product
             WHERE variant.product_id = product.id
               AND variant.store_id IS NULL
            """
        )
    )

    _drop_unique_on("brands", ["slug"])
    _drop_unique_on("categories", ["slug"])
    _drop_unique_on("products", ["slug"])
    _drop_unique_on("product_variants", ["sku"])
    _drop_unique_on("stock_locations", ["code"])

    _create_fk("products", "fk_products_store_id_stores", ["store_id"])
    _create_fk("product_variants", "fk_product_variants_store_id_stores", ["store_id"])
    _create_fk("stock_locations", "fk_stock_locations_store_id_stores", ["store_id"])

    for table in ("brands", "categories", "products", "product_variants", "stock_locations"):
        op.alter_column(
            table, "store_id", existing_type=postgresql.UUID(as_uuid=True), nullable=False
        )

    _create_unique("brands", "uq_brands_store_slug", ["store_id", "slug"])
    _create_unique("categories", "uq_categories_store_slug", ["store_id", "slug"])
    _create_unique("products", "uq_products_store_slug", ["store_id", "slug"])
    _create_unique("product_variants", "uq_variants_store_sku", ["store_id", "sku"])
    _create_unique("stock_locations", "uq_stock_locations_store_code", ["store_id", "code"])


def downgrade() -> None:
    for table, name in (
        ("stock_locations", "uq_stock_locations_store_code"),
        ("product_variants", "uq_variants_store_sku"),
        ("products", "uq_products_store_slug"),
        ("categories", "uq_categories_store_slug"),
        ("brands", "uq_brands_store_slug"),
    ):
        if name in _unique_names(table):
            op.drop_constraint(name, table, type_="unique")

    for table in ("brands", "categories", "products", "product_variants", "stock_locations"):
        op.alter_column(
            table, "store_id", existing_type=postgresql.UUID(as_uuid=True), nullable=True
        )

    if "fk_stock_locations_store_id_stores" in _foreign_key_names("stock_locations"):
        op.drop_constraint(
            "fk_stock_locations_store_id_stores", "stock_locations", type_="foreignkey"
        )
    if "fk_product_variants_store_id_stores" in _foreign_key_names("product_variants"):
        op.drop_constraint(
            "fk_product_variants_store_id_stores", "product_variants", type_="foreignkey"
        )
    if "fk_products_store_id_stores" in _foreign_key_names("products"):
        op.drop_constraint("fk_products_store_id_stores", "products", type_="foreignkey")
    if "is_platform_admin" in _columns("users"):
        op.drop_column("users", "is_platform_admin")
