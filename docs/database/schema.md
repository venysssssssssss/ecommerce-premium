# Database Schema

## Entity-Relationship Summary

```
users ──────────────┐
brands ─────────────┤
categories ─────────┤
  │                 │
  ▼                 │
products ───────────┤
  ├── product_variants ─── inventory_levels ─── stock_locations
  ├── product_images     ├── stock_reservations
  │                       └── inventory_movements
  ▼
promotions ──────────┤
  └── coupon_redemptions

carts ───────────────┤
  └── cart_items ────┘

orders ──────────────┤
  ├── order_items ───┘
  ├── order_addresses
  ├── order_payments
  └── order_status_history

audit_logs ──────────┘
outbox_events
idempotency_keys
```

## Key Tables

| Table | Purpose | Key Indexes |
|-------|---------|-------------|
| products | Catalog items | slug, status, category_id, brand_id |
| product_variants | SKU/variants | sku (unique), product_id |
| inventory_levels | Stock per variant/location | variant_id, quantity |
| carts | Shopping cart | customer_id, session_id |
| orders | Placed orders | order_number (unique), status, created_at |
| order_status_history | Status timeline | order_id, created_at |
| promotions | Discounts/coupons | coupon_code, is_active |
| audit_logs | Admin action log | user_id, action, entity_type, created_at |
| outbox_events | Async event queue | status, created_at |

## Naming Conventions

- Table names: plural, snake_case
- Column names: snake_case
- Primary keys: `id` (UUID)
- Foreign keys: `{table}_id`
- Timestamps: `created_at`, `updated_at` (UTC)
