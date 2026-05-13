"""Add SaaS multi-tenancy, checkout sessions, price history, indexes

Revision ID: 002_saas_checkout
Revises: 001_initial
Create Date: 2026-05-12
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "002_saas_checkout"
down_revision: Union[str, None] = "001_initial"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # ============================================================
    # SaaS Multi-Tenancy Tables
    # ============================================================

    op.create_table(
        "tenants",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("uuid_generate_v4()")),
        sa.Column("name", sa.String(255), index=True, nullable=False),
        sa.Column("slug", sa.String(255), unique=True, index=True, nullable=False),
        sa.Column("settings", sa.Text, default="{}"),
        sa.Column("is_active", sa.Boolean, default=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()")),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()")),
    )

    op.create_table(
        "stores",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("uuid_generate_v4()")),
        sa.Column("tenant_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("tenants.id"), index=True, nullable=False),
        sa.Column("name", sa.String(255), nullable=False),
        sa.Column("slug", sa.String(255), unique=True, index=True, nullable=False),
        sa.Column("domain", sa.String(255), default=""),
        sa.Column("currency", sa.String(3), default="BRL"),
        sa.Column("timezone", sa.String(50), default="America/Sao_Paulo"),
        sa.Column("settings", sa.Text, default="{}"),
        sa.Column("is_active", sa.Boolean, default=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()")),
    )

    op.create_table(
        "plans",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("uuid_generate_v4()")),
        sa.Column("name", sa.String(255), nullable=False),
        sa.Column("slug", sa.String(255), unique=True, index=True, nullable=False),
        sa.Column("description", sa.Text, default=""),
        sa.Column("price_monthly", sa.Integer, default=0),
        sa.Column("price_yearly", sa.Integer, default=0),
        sa.Column("features", sa.Text, default="{}"),
        sa.Column("is_active", sa.Boolean, default=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()")),
    )

    op.create_table(
        "tenant_members",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("uuid_generate_v4()")),
        sa.Column("tenant_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("tenants.id"), index=True, nullable=False),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id"), index=True, nullable=False),
        sa.Column("role", sa.String(50), default="customer"),
        sa.Column("permissions", sa.Text, default=""),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()")),
        sa.UniqueConstraint("tenant_id", "user_id", name="uq_tenant_member"),
    )

    op.create_table(
        "subscriptions",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("uuid_generate_v4()")),
        sa.Column("tenant_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("tenants.id"), index=True, nullable=False),
        sa.Column("plan_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("plans.id"), nullable=False),
        sa.Column("status", sa.String(50), default="active", index=True),
        sa.Column("starts_at", sa.DateTime(timezone=True), server_default=sa.text("now()")),
        sa.Column("ends_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("auto_renew", sa.Boolean, default=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()")),
    )

    op.create_table(
        "entitlements",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("uuid_generate_v4()")),
        sa.Column("subscription_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("subscriptions.id"), index=True, nullable=False),
        sa.Column("feature_key", sa.String(100), nullable=False),
        sa.Column("max_value", sa.Integer, default=-1),
        sa.Column("current_value", sa.Integer, default=0),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()")),
    )

    op.create_table(
        "feature_flags",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("uuid_generate_v4()")),
        sa.Column("tenant_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("tenants.id"), index=True, nullable=False),
        sa.Column("flag_key", sa.String(100), nullable=False),
        sa.Column("enabled", sa.Boolean, default=False),
        sa.Column("rules", sa.Text, default="{}"),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()")),
        sa.UniqueConstraint("tenant_id", "flag_key", name="uq_feature_flag_tenant"),
    )

    # ============================================================
    # Checkout Sessions
    # ============================================================

    op.create_table(
        "checkout_sessions",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("uuid_generate_v4()")),
        sa.Column("cart_id", postgresql.UUID(as_uuid=True), index=True, nullable=False),
        sa.Column("customer_name", sa.String(255), default=""),
        sa.Column("customer_email", sa.String(255), default=""),
        sa.Column("customer_phone", sa.String(50), default=""),
        sa.Column("shipping_method", sa.String(50), default="store_pickup"),
        sa.Column("shipping_data", sa.Text, default="{}"),
        sa.Column("status", sa.String(50), default="started"),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()")),
        sa.Column("expires_at", sa.DateTime(timezone=True)),
    )

    # ============================================================
    # Price History
    # ============================================================

    op.create_table(
        "price_history",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("uuid_generate_v4()")),
        sa.Column("variant_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("product_variants.id"), index=True, nullable=False),
        sa.Column("old_price", sa.Numeric(10, 2), nullable=False),
        sa.Column("new_price", sa.Numeric(10, 2), nullable=False),
        sa.Column("old_promotional_price", sa.Numeric(10, 2), nullable=True),
        sa.Column("new_promotional_price", sa.Numeric(10, 2), nullable=True),
        sa.Column("changed_by", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=True),
        sa.Column("reason", sa.String(255), default=""),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), index=True),
    )

    # ============================================================
    # New columns on existing tables
    # ============================================================

    op.add_column("orders", sa.Column("idempotency_key", sa.String(100), default="", index=True))

    # ============================================================
    # New composite indexes for catalog performance
    # ============================================================

    op.create_index("ix_products_status_store", "products", ["status", "store_id"])
    op.create_index("ix_products_category", "products", ["category_id"])
    op.create_index("ix_products_brand", "products", ["brand_id"])
    op.create_index("ix_products_featured", "products", ["is_featured"])
    op.create_index("ix_products_created", "products", ["created_at"])
    op.create_index("ix_variants_product_active", "product_variants", ["product_id", "is_active"])
    op.create_index("ix_inventory_variant_loc", "inventory_levels", ["variant_id", "location_id"])

    # Add index on idempotency_key
    op.create_index("ix_orders_idempotency", "orders", ["idempotency_key"])


def downgrade() -> None:
    # Remove indexes
    op.drop_index("ix_orders_idempotency")
    op.drop_index("ix_inventory_variant_loc")
    op.drop_index("ix_variants_product_active")
    op.drop_index("ix_products_created")
    op.drop_index("ix_products_featured")
    op.drop_index("ix_products_brand")
    op.drop_index("ix_products_category")
    op.drop_index("ix_products_status_store")

    # Remove column
    op.drop_column("orders", "idempotency_key")

    # Drop tables in reverse dependency order
    op.drop_table("price_history")
    op.drop_table("checkout_sessions")
    op.drop_table("feature_flags")
    op.drop_table("entitlements")
    op.drop_table("subscriptions")
    op.drop_table("tenant_members")
    op.drop_table("plans")
    op.drop_table("stores")
    op.drop_table("tenants")
