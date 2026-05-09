"""Initial database schema - all tables

Revision ID: 001_initial
Revises:
Create Date: 2026-05-09
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers
revision: str = "001_initial"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute("CREATE EXTENSION IF NOT EXISTS \"uuid-ossp\"")
    op.execute("CREATE EXTENSION IF NOT EXISTS \"pg_trgm\"")

    # Users
    op.create_table(
        "users",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("uuid_generate_v4()")),
        sa.Column("name", sa.String(255), nullable=False),
        sa.Column("email", sa.String(255), unique=True, index=True, nullable=False),
        sa.Column("hashed_password", sa.String(255), nullable=False),
        sa.Column("is_active", sa.Boolean, default=True),
        sa.Column("is_admin", sa.Boolean, default=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()")),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()")),
    )

    # Brands
    op.create_table(
        "brands",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("uuid_generate_v4()")),
        sa.Column("name", sa.String(255), index=True, nullable=False),
        sa.Column("slug", sa.String(255), unique=True, index=True, nullable=False),
        sa.Column("description", sa.Text, default=""),
        sa.Column("logo_url", sa.String(500), default=""),
        sa.Column("is_active", sa.Boolean, default=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()")),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()")),
    )

    # Categories
    op.create_table(
        "categories",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("uuid_generate_v4()")),
        sa.Column("name", sa.String(255), index=True, nullable=False),
        sa.Column("slug", sa.String(255), unique=True, index=True, nullable=False),
        sa.Column("description", sa.Text, default=""),
        sa.Column("image_url", sa.String(500), default=""),
        sa.Column("parent_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("categories.id"), nullable=True),
        sa.Column("sort_order", sa.Integer, default=0),
        sa.Column("is_active", sa.Boolean, default=True),
        sa.Column("seo_title", sa.String(255), default=""),
        sa.Column("seo_description", sa.Text, default=""),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()")),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()")),
    )

    # Products
    op.create_table(
        "products",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("uuid_generate_v4()")),
        sa.Column("store_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("name", sa.String(500), index=True, nullable=False),
        sa.Column("slug", sa.String(500), unique=True, index=True, nullable=False),
        sa.Column("short_description", sa.String(500), default=""),
        sa.Column("description", sa.Text, default=""),
        sa.Column("brand_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("brands.id"), nullable=True),
        sa.Column("category_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("categories.id"), nullable=True),
        sa.Column("status", sa.String(20), default="draft", index=True),
        sa.Column("is_featured", sa.Boolean, default=False),
        sa.Column("tags", sa.Text, default=""),
        sa.Column("seo_title", sa.String(255), default=""),
        sa.Column("seo_description", sa.Text, default=""),
        sa.Column("og_image_url", sa.String(500), default=""),
        sa.Column("warranty", sa.String(255), default=""),
        sa.Column("accessories_included", sa.Text, default=""),
        sa.Column("invoice_available", sa.Boolean, default=False),
        sa.Column("battery_health", sa.Integer, nullable=True),
        sa.Column("imei_serial", sa.String(100), default=""),
        sa.Column("model_compatible", sa.String(500), default=""),
        sa.Column("material", sa.String(255), default=""),
        sa.Column("protection_type", sa.String(255), default=""),
        sa.Column("reinforced_edge", sa.Boolean, default=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()")),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()")),
    )

    # Product Variants
    op.create_table(
        "product_variants",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("uuid_generate_v4()")),
        sa.Column("product_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("products.id"), index=True, nullable=False),
        sa.Column("sku", sa.String(100), unique=True, index=True, nullable=False),
        sa.Column("name", sa.String(255), nullable=False),
        sa.Column("color", sa.String(100), default=""),
        sa.Column("storage", sa.String(50), default=""),
        sa.Column("ram", sa.String(50), default=""),
        sa.Column("condition", sa.String(50), default="new"),
        sa.Column("price", sa.Numeric(10, 2), default=0),
        sa.Column("promotional_price", sa.Numeric(10, 2), nullable=True),
        sa.Column("cost_price", sa.Numeric(10, 2), nullable=True),
        sa.Column("weight_grams", sa.Integer, default=0),
        sa.Column("is_active", sa.Boolean, default=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()")),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()")),
    )

    # Product Images
    op.create_table(
        "product_images",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("uuid_generate_v4()")),
        sa.Column("product_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("products.id"), index=True, nullable=False),
        sa.Column("url", sa.String(1000), nullable=False),
        sa.Column("alt_text", sa.String(255), default=""),
        sa.Column("sort_order", sa.Integer, default=0),
        sa.Column("is_primary", sa.Boolean, default=False),
    )

    # Stock Locations
    op.create_table(
        "stock_locations",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("uuid_generate_v4()")),
        sa.Column("store_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("name", sa.String(255), nullable=False),
        sa.Column("code", sa.String(50), unique=True, nullable=False),
        sa.Column("is_active", sa.Boolean, default=True),
    )

    # Inventory Levels
    op.create_table(
        "inventory_levels",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("uuid_generate_v4()")),
        sa.Column("variant_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("product_variants.id"), index=True, nullable=False),
        sa.Column("location_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("stock_locations.id"), nullable=True),
        sa.Column("quantity", sa.Integer, default=0),
        sa.Column("reserved_quantity", sa.Integer, default=0),
        sa.Column("low_stock_threshold", sa.Integer, default=5),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()")),
        sa.UniqueConstraint("variant_id", "location_id", name="uq_inventory_variant_location"),
    )

    # Stock Reservations
    op.create_table(
        "stock_reservations",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("uuid_generate_v4()")),
        sa.Column("variant_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("product_variants.id"), index=True, nullable=False),
        sa.Column("cart_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("quantity", sa.Integer, default=0),
        sa.Column("reserved_at", sa.DateTime(timezone=True), server_default=sa.text("now()")),
        sa.Column("expires_at", sa.DateTime(timezone=True)),
    )

    # Inventory Movements
    op.create_table(
        "inventory_movements",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("uuid_generate_v4()")),
        sa.Column("variant_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("product_variants.id"), index=True, nullable=False),
        sa.Column("location_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("stock_locations.id"), nullable=True),
        sa.Column("type", sa.String(50), nullable=False),
        sa.Column("quantity_change", sa.Integer, nullable=False),
        sa.Column("reason", sa.String(500), default=""),
        sa.Column("performed_by", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), index=True),
    )

    # Carts
    op.create_table(
        "carts",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("uuid_generate_v4()")),
        sa.Column("customer_id", postgresql.UUID(as_uuid=True), nullable=True, index=True),
        sa.Column("session_id", sa.String(255), default="", index=True),
        sa.Column("subtotal", sa.Numeric(10, 2), default=0),
        sa.Column("discount", sa.Numeric(10, 2), default=0),
        sa.Column("shipping_cost", sa.Numeric(10, 2), default=0),
        sa.Column("total", sa.Numeric(10, 2), default=0),
        sa.Column("coupon_code", sa.String(100), default=""),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()")),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()")),
        sa.Column("expires_at", sa.DateTime(timezone=True)),
    )

    # Cart Items
    op.create_table(
        "cart_items",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("uuid_generate_v4()")),
        sa.Column("cart_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("carts.id"), index=True, nullable=False),
        sa.Column("variant_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("product_variants.id"), nullable=True),
        sa.Column("product_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("products.id"), nullable=True),
        sa.Column("product_name", sa.String(500), nullable=False),
        sa.Column("variant_name", sa.String(500), default=""),
        sa.Column("sku", sa.String(100), nullable=False),
        sa.Column("quantity", sa.Integer, default=1),
        sa.Column("unit_price", sa.Numeric(10, 2), nullable=False),
        sa.Column("total_price", sa.Numeric(10, 2), nullable=False),
        sa.Column("image_url", sa.String(1000), default=""),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()")),
    )

    # Orders
    op.create_table(
        "orders",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("uuid_generate_v4()")),
        sa.Column("store_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("order_number", sa.String(50), unique=True, index=True, nullable=False),
        sa.Column("customer_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("customer_name", sa.String(255), nullable=False),
        sa.Column("customer_email", sa.String(255), nullable=False),
        sa.Column("customer_phone", sa.String(50), nullable=False),
        sa.Column("status", sa.String(50), index=True, default="pending_payment"),
        sa.Column("subtotal", sa.Numeric(10, 2), default=0),
        sa.Column("discount", sa.Numeric(10, 2), default=0),
        sa.Column("shipping_cost", sa.Numeric(10, 2), default=0),
        sa.Column("total", sa.Numeric(10, 2), default=0),
        sa.Column("coupon_code", sa.String(100), default=""),
        sa.Column("shipping_method", sa.String(50), default="delivery"),
        sa.Column("tracking_code", sa.String(100), default=""),
        sa.Column("notes", sa.Text, default=""),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), index=True),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()")),
    )

    # Order Items
    op.create_table(
        "order_items",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("uuid_generate_v4()")),
        sa.Column("order_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("orders.id"), index=True, nullable=False),
        sa.Column("variant_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("product_variants.id"), nullable=True),
        sa.Column("product_name", sa.String(500), nullable=False),
        sa.Column("variant_name", sa.String(500), default=""),
        sa.Column("sku", sa.String(100), nullable=False),
        sa.Column("quantity", sa.Integer, default=1),
        sa.Column("unit_price", sa.Numeric(10, 2), nullable=False),
        sa.Column("total_price", sa.Numeric(10, 2), nullable=False),
        sa.Column("image_url", sa.String(1000), default=""),
    )

    # Order Addresses
    op.create_table(
        "order_addresses",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("uuid_generate_v4()")),
        sa.Column("order_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("orders.id"), index=True, nullable=False),
        sa.Column("type", sa.String(20), default="shipping"),
        sa.Column("street", sa.String(500), nullable=False),
        sa.Column("number", sa.String(20), nullable=False),
        sa.Column("complement", sa.String(255), default=""),
        sa.Column("neighborhood", sa.String(255), nullable=False),
        sa.Column("city", sa.String(255), nullable=False),
        sa.Column("state", sa.String(2), nullable=False),
        sa.Column("zip_code", sa.String(10), nullable=False),
        sa.Column("recipient_name", sa.String(255), nullable=False),
        sa.Column("recipient_phone", sa.String(50), nullable=False),
    )

    # Order Payments
    op.create_table(
        "order_payments",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("uuid_generate_v4()")),
        sa.Column("order_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("orders.id"), index=True, nullable=False),
        sa.Column("method", sa.String(50), nullable=False),
        sa.Column("amount", sa.Numeric(10, 2), nullable=False),
        sa.Column("status", sa.String(50), default="pending"),
        sa.Column("external_id", sa.String(255), default=""),
        sa.Column("pix_code", sa.Text, default=""),
        sa.Column("pix_qr_code_url", sa.String(1000), default=""),
        sa.Column("paid_at", sa.DateTime(timezone=True), nullable=True),
    )

    # Order Status History
    op.create_table(
        "order_status_history",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("uuid_generate_v4()")),
        sa.Column("order_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("orders.id"), index=True, nullable=False),
        sa.Column("old_status", sa.String(50), nullable=False),
        sa.Column("new_status", sa.String(50), nullable=False),
        sa.Column("changed_by", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=True),
        sa.Column("reason", sa.String(500), default=""),
        sa.Column("note", sa.Text, default=""),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), index=True),
    )

    # Promotions
    op.create_table(
        "promotions",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("uuid_generate_v4()")),
        sa.Column("store_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("name", sa.String(255), nullable=False),
        sa.Column("description", sa.Text, default=""),
        sa.Column("type", sa.String(50), nullable=False),
        sa.Column("discount_value", sa.Numeric(10, 2), default=0),
        sa.Column("starts_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("ends_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("is_active", sa.Boolean, default=True),
        sa.Column("priority", sa.Integer, default=0),
        sa.Column("stackable", sa.Boolean, default=False),
        sa.Column("usage_limit_total", sa.Integer, default=0),
        sa.Column("usage_limit_per_customer", sa.Integer, default=0),
        sa.Column("min_cart_total", sa.Numeric(10, 2), default=0),
        sa.Column("eligible_product_ids", sa.Text, default=""),
        sa.Column("eligible_category_ids", sa.Text, default=""),
        sa.Column("eligible_brand_ids", sa.Text, default=""),
        sa.Column("coupon_code", sa.String(100), default="", index=True),
        sa.Column("usage_count", sa.Integer, default=0),
        sa.Column("created_by", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()")),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()")),
    )

    # Audit Logs
    op.create_table(
        "audit_logs",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("uuid_generate_v4()")),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=True, index=True),
        sa.Column("action", sa.String(100), index=True, nullable=False),
        sa.Column("entity_type", sa.String(100), index=True, nullable=False),
        sa.Column("entity_id", sa.String(255), nullable=False),
        sa.Column("changes", sa.Text, default="{}"),
        sa.Column("ip_address", sa.String(50), default=""),
        sa.Column("user_agent", sa.String(500), default=""),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), index=True),
    )

    # Outbox Events
    op.create_table(
        "outbox_events",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("uuid_generate_v4()")),
        sa.Column("aggregate_type", sa.String(100), nullable=False),
        sa.Column("aggregate_id", sa.String(255), nullable=False),
        sa.Column("event_type", sa.String(100), nullable=False),
        sa.Column("payload", sa.Text, nullable=False),
        sa.Column("status", sa.String(20), default="pending", index=True),
        sa.Column("retry_count", sa.Integer, default=0),
        sa.Column("max_retries", sa.Integer, default=5),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), index=True),
        sa.Column("processed_at", sa.DateTime(timezone=True), nullable=True),
    )

    # Idempotency Keys
    op.create_table(
        "idempotency_keys",
        sa.Column("key", sa.String(255), primary_key=True),
        sa.Column("response", sa.Text, nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()")),
        sa.Column("expires_at", sa.DateTime(timezone=True)),
    )

    # Indexes
    op.create_index("idx_products_category_status", "products", ["category_id", "status"])
    op.create_index("idx_products_brand_status", "products", ["brand_id", "status"])
    op.create_index("idx_orders_customer", "orders", ["customer_id"])
    op.create_index("idx_orders_created", "orders", ["created_at"])
    op.create_index("idx_inventory_levels_qty", "inventory_levels", ["quantity"])


def downgrade() -> None:
    op.drop_table("idempotency_keys")
    op.drop_table("outbox_events")
    op.drop_table("audit_logs")
    op.drop_table("promotions")
    op.drop_table("order_status_history")
    op.drop_table("order_payments")
    op.drop_table("order_addresses")
    op.drop_table("order_items")
    op.drop_table("orders")
    op.drop_table("cart_items")
    op.drop_table("carts")
    op.drop_table("inventory_movements")
    op.drop_table("stock_reservations")
    op.drop_table("inventory_levels")
    op.drop_table("stock_locations")
    op.drop_table("product_images")
    op.drop_table("product_variants")
    op.drop_table("products")
    op.drop_table("categories")
    op.drop_table("brands")
    op.drop_table("users")
