# SaaS Refactor — FAST SHOPPING Ecommerce Platform

**Date**: 2026-05-12
**Status**: Approved
**Approach**: Option A — Sequential phases

## Architecture Overview

Monolith modular (FastAPI) with hexagonal boundaries. Routes → Services → Repositories → Models. Tenant-aware at the database layer via `store_id` FK + repository filtering. Public catalog cached via Redis. Async worker (Arq) for outbox, notifications, cache invalidation, and reservation expiry.

## Phase 1 — Technical Audit ✅

Completed. See diagnosis above. Key findings: no auth on admin routes, public catalog counts via `len(all())`, stock is approximated, checkout is fake, Meilisearch fails silently.

## Phase 2 — Catalog & Admin Performance

**Goal**: Real counts, real stock, lean payloads, Redis cache, proper indexes.

### Changes
- `/public/products`: `select(func.count(Product.id))` instead of `len(scalars().all())`
- `/public/products`: Product list DTO — no full variant/image eager load for list
- `/public/products`: Real stock via `func.sum(InventoryLevel.quantity - InventoryLevel.reserved_quantity)` aggregate
- `/admin/products`: Same count fix, real stock aggregate, `selectinload` where needed
- `/admin/dashboard`: Single aggregated query or concurrent gather
- New: `inventory_service.py` with `get_available_stock(variant_id)` and `get_product_stock(product_id)`
- Redis cache for `/public/products` — key: `catalog:{store_slug}:{hash(filters)}`, TTL: 300s
- Cache invalidation via outbox events on product/variant/price/category mutations
- New: `GET /public/home` — featured products, categories, promotions aggregated
- New DB indexes: `products(slug)`, `products(status)`, `products(store_id)`, `products(category_id)`, `products(brand_id)`, `products(created_at DESC)`, `products(is_featured)`, `product_variants(product_id, is_active)`, `inventory_levels(variant_id, location_id)`

### Files changed
- `apps/api/src/api/v1/public/catalog.py`
- `apps/api/src/api/v1/admin/products.py`
- `apps/api/src/api/v1/admin/dashboard.py`  
- `apps/api/src/api/v1/admin/inventory.py`
- New: `apps/api/src/domain/catalog/services.py`
- New: `apps/api/src/infrastructure/cache/catalog_cache.py`
- New: `apps/api/src/infrastructure/db/indexes.py` (or migration)

## Phase 3 — Multi-tenancy SaaS

**Goal**: Tenant/Store/Plan/Subscription/Entitlement models, tenant-aware queries, get_current_tenant dependency.

### New Models
- `Tenant`: id, name, slug, is_active, settings (JSON), created_at
- `Store`: id, tenant_id (FK), name, slug, domain, currency, timezone, is_active
- `TenantMember`: id, tenant_id, user_id, role (FK)
- `Plan`: id, name, slug, price_monthly, price_yearly, features (JSON), is_active
- `Subscription`: id, tenant_id, plan_id, status, starts_at, ends_at, auto_renew
- `Entitlement`: id, subscription_id, feature_key, max_value, current_value (tracked by UsageMetric)
- `FeatureFlag`: id, tenant_id, flag_key, enabled, rules (JSON)

### Changes
- Store model FK fix: `Product.store_id → FK(stores.id)`, same for StockLocation, Order, Promotion
- `get_current_tenant` FastAPI dependency — extracts tenant from subdomain/header/token
- Repository base class `TenantAwareRepository` with `_tenant_filter(query)`
- Admin routes: all queries filtered by current tenant
- Public routes: filtered by store slug
- Migration: create tenant/store tables, seed FAST SHOPPING tenant + store
- Seed: `fast-shopping` tenant with admin plan (unlimited)

### Files changed
- `apps/api/src/infrastructure/db/models.py` — add new models + FK constraints
- `apps/api/src/api/v1/dependencies/auth.py` — get_current_tenant
- `apps/api/src/infrastructure/db/repositories/base.py`
- `apps/api/src/api/v1/admin/*.py` — tenant-filter all admin queries
- `apps/api/src/scripts/seed.py` — seed tenant/store
- New migration: `alembic/versions/xxxx_multi_tenant.py`

## Phase 4 — Security

**Goal**: Auth dependency, RBAC enforcement, Redis rate limit, CORS hardening, secret validation.

### Changes
- `require_auth` dependency — validates JWT, returns current user
- `require_permission(permission)` dependency — checks RBAC via `ROLES` dict
- Apply `require_auth` + `require_permission` to ALL admin routes
- Redis rate limiter — `RateLimiterRedis` using sorted sets
- CORS: origin list from env, per-environment config
- Main: conditional `/docs`, `/openapi.json` (disabled in production)
- Caddyfile: restrict `/metrics` to internal or auth
- Idempotency-Key for checkout complete, inventory adjustment, product create/update
- `AuditLog` auto-creation on admin mutations
- Upload validation: MIME type + file size limits

### Files changed
- `apps/api/src/core/security.py` — Redis rate limiter, auth dependency
- `apps/api/src/api/v1/admin/*.py` — add dependencies
- `apps/api/src/main.py` — conditional docs, CORS env
- `infra/caddy/Caddyfile` — harden routes
- `apps/api/src/api/v1/customer/checkout.py` — idempotency key

## Phase 5 — Checkout & Payments

**Goal**: Real checkout session, payment provider abstraction, stock reservation with expiry, idempotency, order state machine.

### Changes
- New model: `CheckoutSession` — cart_id, customer data, shipping data, payment method, status
- `start_checkout` persists `CheckoutSession` with customer + shipping from request
- `complete_checkout` reads from `CheckoutSession`, creates order with real data
- `PaymentProvider` abstract class — `create_payment()`, `check_status()`, `handle_webhook()`
- `FakePaymentProvider` — simulates Pix/Boleto/Card with configurable behavior
- Webhook endpoint: `POST /api/v1/webhooks/payment/{provider}` — HMAC signature validation
- Order state machine: `pending_payment → paid → confirmed → picking → shipped → delivered`, `canceled` from any pre-shipped
- Stock reservation: `reserved_quantity` incremented atomically with `SELECT ... FOR UPDATE`
- `release_expired_reservations` — already exists in worker
- Outbox events: `OrderCreated`, `PaymentConfirmed`, `StockReserved`, `StockCommitted`

### Files changed
- `apps/api/src/infrastructure/db/models.py` — CheckoutSession model
- `apps/api/src/api/v1/customer/checkout.py` — real session persistence
- New: `apps/api/src/infrastructure/payments/base.py` — PaymentProvider ABC
- New: `apps/api/src/infrastructure/payments/fake.py` — FakePaymentProvider
- New: `apps/api/src/api/v1/webhooks/payment.py` — webhook handler
- `apps/api/src/domain/orders/state_machine.py` — order transitions

## Phase 6 — Observability

**Goal**: Structured logging, endpoint metrics, cache metrics, health checks, production Docker.

### Changes
- `structlog` for structured JSON logging with `correlation_id` via middleware
- Prometheus metrics: `http_requests_total`, `http_request_duration_seconds` (per endpoint/status)
- Cache metrics: `cache_hits_total`, `cache_misses_total`
- Queue metrics: `outbox_events_total`, `outbox_events_failed`
- `/health` expanded: DB, Redis, Meilisearch, MinIO status
- `/ready` checks all dependencies
- `Dockerfile.storefront`: `next build && next start` in production
- `Dockerfile.admin`: same production build

### Files changed
- `apps/api/src/core/logging.py` — structlog
- `apps/api/src/core/telemetry.py` — expanded metrics
- `apps/api/src/main.py` — correlation_id middleware, health expansion
- `infra/compose/Dockerfile.storefront` — production build
- `infra/compose/Dockerfile.admin` — production build

## Acceptance Criteria (All Phases)

- [ ] `ruff check .` passes
- [ ] `mypy src/` passes or deviations justified
- [ ] `pytest` passes
- [ ] Public product list uses real COUNT, not `len(all())`
- [ ] Stock is real aggregate, not approximation
- [ ] Admin routes require auth/RBAC
- [ ] Public catalog has Redis cache
- [ ] Checkout uses atomic stock reservation (FOR UPDATE)
- [ ] Meilisearch failure logs warning on admin, degrades gracefully on public
- [ ] Docker production uses `next start`, not `next dev`
- [ ] No default secrets in production without override
- [ ] Migrations are idempotent
- [ ] No admin query misses tenant/store filter

## Rollback

Each phase is independently revertible:
- Phase 2: revert catalog/admin route files, drop new indexes
- Phase 3: revert models + migration (downgrade), remove dependency from routes
- Phase 4: remove auth dependency decorators, switch back to in-memory rate limiter
- Phase 5: revert to simple checkout, keep CheckoutSession table (no harm)
- Phase 6: revert logging/metric changes, keep Docker improvements
