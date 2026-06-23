# Database Schema

Banco principal: PostgreSQL 16.

Banco local padrão: **`fastshopping`**. As tabelas são criadas no schema ativo do PostgreSQL; no setup padrão, isso é `public`.

## Como inspecionar local

```bash
docker exec fastshopping-postgres psql -U fastshopping -d fastshopping -c "\dt public.*"
docker exec fastshopping-postgres psql -U fastshopping -d fastshopping -c "select version_num from alembic_version;"
```

## Migrações

- Config: `apps/api/alembic.ini`.
- Env: `apps/api/alembic/env.py`.
- Versions: `apps/api/alembic/versions/`.
- Modelos: `apps/api/src/infrastructure/db/models.py`.

Comandos:

```bash
make migrate
make migrate-create name="describe change"
```

## Reset e seed local

```bash
docker compose up -d postgres redis minio meilisearch mailpit
make migrate
make seed
```

`make seed` é destrutivo para o banco/schema local configurado porque chama `reset-db-schema` antes de carregar dados demo.

## Tabelas por domínio

Fonte real: `apps/api/src/infrastructure/db/models.py`.

| Domínio | Tabelas |
|---|---|
| Identity/Auth | `users`, `oauth_accounts`, `invite_tokens` |
| Tenant/SaaS | `tenants`, `stores`, `tenant_members`, `role_permissions`, `plans`, `subscriptions`, `entitlements`, `feature_flags` |
| Catalog | `brands`, `categories`, `products`, `product_variants`, `product_images`, `reviews`, `price_history` |
| Inventory | `stock_locations`, `inventory_levels`, `stock_reservations`, `inventory_movements` |
| Cart/Checkout/Orders | `carts`, `cart_items`, `cart_share_tokens`, `checkout_sessions`, `orders`, `order_items`, `order_addresses`, `order_payments`, `order_status_history` |
| Promotions/Growth | `promotions`, `admin_action_dismissals` |
| Notifications/Integrations | `message_templates`, `customer_consents`, `webhook_configs`, `api_keys`, `notification_templates`, `admin_notifications` |
| Audit/Async | `audit_logs`, `outbox_events`, `idempotency_keys`, `custom_design_requests`, `customer_addresses` |

## ERD resumido

```mermaid
erDiagram
    TENANTS ||--o{ STORES : owns
    TENANTS ||--o{ TENANT_MEMBERS : has
    USERS ||--o{ TENANT_MEMBERS : joins
    USERS ||--o{ OAUTH_ACCOUNTS : authenticates
    TENANTS ||--o{ SUBSCRIPTIONS : subscribes
    PLANS ||--o{ SUBSCRIPTIONS : selected_by
    TENANTS ||--o{ ENTITLEMENTS : limits
    TENANTS ||--o{ ROLE_PERMISSIONS : overrides

    STORES ||--o{ BRANDS : has
    STORES ||--o{ CATEGORIES : has
    STORES ||--o{ PRODUCTS : sells
    BRANDS ||--o{ PRODUCTS : brands
    CATEGORIES ||--o{ PRODUCTS : categorizes
    PRODUCTS ||--o{ PRODUCT_VARIANTS : variants
    PRODUCTS ||--o{ PRODUCT_IMAGES : images
    PRODUCT_VARIANTS ||--o{ INVENTORY_LEVELS : stocked_as
    STOCK_LOCATIONS ||--o{ INVENTORY_LEVELS : stores
    PRODUCT_VARIANTS ||--o{ STOCK_RESERVATIONS : reserves
    PRODUCT_VARIANTS ||--o{ INVENTORY_MOVEMENTS : moves

    STORES ||--o{ CARTS : receives
    CARTS ||--o{ CART_ITEMS : contains
    PRODUCT_VARIANTS ||--o{ CART_ITEMS : selected
    CARTS ||--o{ CHECKOUT_SESSIONS : starts
    CARTS ||--o{ CART_SHARE_TOKENS : shares

    STORES ||--o{ ORDERS : receives
    USERS ||--o{ ORDERS : places
    ORDERS ||--o{ ORDER_ITEMS : contains
    ORDERS ||--o{ ORDER_ADDRESSES : ships_to
    ORDERS ||--o{ ORDER_PAYMENTS : paid_by
    ORDERS ||--o{ ORDER_STATUS_HISTORY : tracks
    PRODUCT_VARIANTS ||--o{ ORDER_ITEMS : purchased

    STORES ||--o{ PROMOTIONS : defines
    PRODUCTS ||--o{ REVIEWS : reviewed
    USERS ||--o{ REVIEWS : writes
    USERS ||--o{ CUSTOMER_ADDRESSES : owns
    USERS ||--o{ CUSTOMER_CONSENTS : grants

    STORES ||--o{ AUDIT_LOGS : records
    STORES ||--o{ OUTBOX_EVENTS : emits
    STORES ||--o{ ADMIN_NOTIFICATIONS : notifies
```

## Multi-tenant invariants

- Dados operacionais devem ser filtrados por `store_id` ou por tenant/store resolvido.
- Admin deve validar membership e permissão antes de mutation.
- Storefront público usa `X-Store-Slug` para resolver loja ativa.
- Novas tabelas com dados de loja devem ter `store_id` quando aplicável.
- Novas tabelas SaaS/admin globais devem ter `tenant_id` quando aplicável.

## Seed local

Script: `apps/api/src/scripts/seed.py`.

Cria:

- admin local `admin@fastshopping.com.br` / `Admin@2026!`;
- planos default;
- loja principal `fast-shopping`;
- demos `demo-celulares-assistencia`, `demo-materiais-obra`, `demo-bossa-presentes`;
- categorias, marcas, produtos, variantes, estoque, clientes, pedidos e campanhas demo.

## Segurança de dados em QA/dev

- `reset-db-schema` é destrutivo.
- Testes de integração podem dropar tabelas no banco configurado pela fixture.
- Nunca rode testes destrutivos contra banco compartilhado sem backup.
- Para recuperar ambiente local demo: `make migrate && make seed`.

## Checklist para alterar schema

1. Alterar modelos SQLAlchemy.
2. Criar migration com `make migrate-create name="..."`.
3. Revisar migration gerada.
4. Rodar `make migrate`.
5. Atualizar seed se nova tabela precisar de dados demo.
6. Atualizar este documento.
7. Rodar testes do caminho alterado.
