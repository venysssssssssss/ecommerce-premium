# Arquitetura

FAST SHOPPING / FastShopping usa arquitetura headless commerce multi-app, com backend FastAPI, apps Next.js e serviços de dados em Docker/infra.

## Princípios

- Domínio isolado de frameworks quando possível.
- API versionada em `/api/v1`.
- Multi-tenant por tenant/store e membership.
- Banco PostgreSQL padrão `fastshopping`; tabelas no schema ativo (`public` no setup local/CI padrão).
- Jobs assíncronos via Redis/Arq.
- Docs-as-code e OpenAPI gerado.
- Produção desabilita docs públicas e valida secrets no startup.

## Contexto C4

```mermaid
flowchart TB
    customer[Cliente final]
    merchant[Lojista / operador]
    dev[Desenvolvedor]
    payment[Mercado Pago / Stripe]
    email[Email / WhatsApp / Telegram providers]

    system[FastShopping / FAST SHOPPING Ecommerce]

    customer -->|Compra produtos| system
    merchant -->|Administra loja| system
    dev -->|Contribui e opera| system
    system -->|Cria cobranças / recebe webhooks| payment
    system -->|Envia notificações| email
```

## Containers

```mermaid
flowchart LR
    subgraph Edge
      caddy[Caddy<br/>TLS, headers, routing]
    end

    subgraph Apps
      storefront[Next.js Storefront<br/>apps/storefront :3000]
      admin[Next.js Admin<br/>apps/admin :3001]
      api[FastAPI API<br/>apps/api :8000]
      worker[Arq Worker<br/>apps/api queue]
    end

    subgraph Data
      postgres[(PostgreSQL 16<br/>database fastshopping)]
      redis[(Redis 7<br/>cache + queue)]
      minio[(MinIO<br/>media objects)]
      meili[(Meilisearch<br/>catalog search)]
    end

    subgraph Observability
      prometheus[Prometheus]
      grafana[Grafana]
      loki[Loki]
      tempo[Tempo OTLP]
      sentry[Sentry optional]
    end

    caddy --> storefront
    caddy --> admin
    caddy --> api
    storefront --> api
    admin --> api
    api --> postgres
    api --> redis
    api --> minio
    api --> meili
    worker --> redis
    worker --> postgres
    worker --> minio
    api --> prometheus
    prometheus --> grafana
    api --> tempo
    api --> sentry
```

## Backend layers

```mermaid
flowchart TB
    routes[API layer<br/>apps/api/src/api/v1]
    core[Core<br/>config, auth, db, telemetry]
    domain[Domain<br/>orders, inventory, promotions, notifications]
    infra[Infrastructure<br/>SQLAlchemy, Redis, MinIO, payments, search]
    db[(PostgreSQL)]
    external[External providers]

    routes --> core
    routes --> domain
    routes --> infra
    domain --> infra
    infra --> db
    infra --> external
```

## Storefront request flow

```mermaid
sequenceDiagram
    participant Browser
    participant Storefront as Next.js Storefront
    participant API as FastAPI
    participant DB as PostgreSQL
    participant Search as Meilisearch

    Browser->>Storefront: GET /produtos
    Storefront->>API: GET /api/v1/public/products<br/>X-Store-Slug
    API->>DB: resolve store + category/product data
    API->>Search: optional search query
    Search-->>API: hits
    DB-->>API: records
    API-->>Storefront: catalog DTO
    Storefront-->>Browser: SSR/HTML + hydration
```

## Admin request flow

```mermaid
sequenceDiagram
    participant Operator as Lojista
    participant Admin as Next.js Admin
    participant API as FastAPI
    participant Auth as Auth/RBAC deps
    participant DB as PostgreSQL

    Operator->>Admin: POST /admin/login
    Admin->>API: POST /api/v1/auth/login
    API->>DB: verify user/password
    API-->>Admin: access + refresh JWT
    Operator->>Admin: Edit product
    Admin->>API: PATCH /api/v1/admin/products/{id}<br/>Authorization Bearer
    API->>Auth: validate token + permission manage_products
    Auth->>DB: tenant membership + role_permissions
    DB-->>Auth: effective permissions
    API->>DB: update product scoped by store/tenant
    API-->>Admin: updated product
```

## Checkout and order flow

```mermaid
sequenceDiagram
    participant Customer
    participant Storefront
    participant API
    participant DB as PostgreSQL
    participant Payment as Payment Provider
    participant Redis
    participant Worker

    Customer->>Storefront: Complete checkout
    Storefront->>API: POST /api/v1/checkout/{cart_id}/complete
    API->>DB: validate cart, store, customer data
    API->>DB: check inventory + reserve stock
    API->>Payment: create payment intent / fake payment
    Payment-->>API: payment reference + URL/QR
    API->>DB: create order, items, payment, status history
    API->>DB: insert outbox event in same transaction
    API-->>Storefront: order confirmation payload
    Worker->>Redis: poll queue / scheduled jobs
    Worker->>DB: read outbox event
    Worker->>DB: mark processed or retry
```

## Outbox / async jobs

```mermaid
flowchart LR
    api[FastAPI transaction] --> outbox[(outbox_events)]
    api --> redis[(Redis queue)]
    worker[Arq worker] --> redis
    worker --> outbox
    worker --> notify[Notification adapters]
    worker --> search[Meilisearch index]
    worker --> audit[(audit/admin_notifications)]

    outbox -->|pending| worker
    worker -->|processed / failed retry| outbox
```

## Local deploy topology

```mermaid
flowchart TB
    subgraph docker-compose
      caddy[Caddy 80/443]
      api[fastshopping-api 8000]
      worker[fastshopping-worker]
      storefront[fastshopping-storefront 3000]
      admin[fastshopping-admin 3001]
      postgres[fastshopping-postgres 5432]
      redis[fastshopping-redis 6379]
      minio[fastshopping-minio 9050/9051]
      meili[fastshopping-meilisearch 7700]
      mailpit[fastshopping-mailpit 1025/8025]
      prometheus[fastshopping-prometheus 9090]
      grafana[fastshopping-grafana 3030]
      loki[fastshopping-loki 3100]
      tempo[fastshopping-tempo 3200/4317]
    end

    caddy --> storefront
    caddy --> admin
    caddy --> api
    api --> postgres
    api --> redis
    api --> minio
    api --> meili
    worker --> redis
    worker --> postgres
    api --> mailpit
    prometheus --> api
    grafana --> prometheus
    tempo --> api
```

## Runtime env

- Local defaults ficam em `.env.example` e `apps/*/.env.example`.
- Produção usa `.env.production.example` como template.
- `ENVIRONMENT=production` desabilita docs públicas e ativa validação fail-fast de secrets.
- CORS deve ser restrito a origens reais em produção.

## Decisões

ADRs ficam em [../adr/ADR-001-headless-commerce.md](../adr/ADR-001-headless-commerce.md) e arquivos irmãos.
