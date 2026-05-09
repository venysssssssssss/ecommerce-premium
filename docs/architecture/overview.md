# Thuram Cell — Architecture Overview

## High-Level Architecture

```
┌─────────────────────────────────────────────────┐
│                   Caddy (Reverse Proxy)          │
│                  localhost:80/443                │
└────┬──────────┬──────────┬──────────┬───────────┘
     │          │          │          │
     ▼          ▼          ▼          ▼
┌─────────┐┌─────────┐┌─────────┐┌─────────┐
│Storefront││  Admin  ││   API   ││  MinIO  │
│ :3000   ││ :3001   ││  :8000  ││  :9000  │
└─────────┘└─────────┘└────┬────┘└─────────┘
                           │
              ┌────────────┼────────────┐
              ▼            ▼            ▼
         ┌─────────┐ ┌─────────┐ ┌──────────┐
         │PostgreSQL│ │  Redis  │ │Meilisearch│
         │  :5432   │ │ :6379   │ │  :7700   │
         └─────────┘ └─────────┘ └──────────┘
```

## Design Principles

1. **Hexagonal Architecture**: Domain logic is independent of frameworks
2. **Domain-Driven Design**: Rich domain models with behavior
3. **Outbox Pattern**: Eventual consistency for async operations
4. **Ports & Adapters**: External services abstracted behind interfaces
5. **CQRS-lite**: Separate read/write patterns where beneficial

## Backend Structure

```
Domain Layer (Pure Python, no dependencies)
    ↓ implements
Application Layer (Use cases, ports)
    ↓ uses
Infrastructure Layer (SQLAlchemy, Redis, MinIO, Meilisearch)
    ↓ exposed via
API Layer (FastAPI endpoints)
```

## Data Flow: Place Order

```
1. POST /checkout/{cart_id}/complete
2. Validate stock (domain service)
3. Create Order (domain entity)
4. Reserve stock (inventory domain)
5. Save order + items + payment + history (infrastructure)
6. Emit OrderCreated event to outbox (in same DB transaction)
7. Worker picks up outbox event
8. Worker sends notification via configured channels
9. Worker indexes product in Meilisearch if needed
```

## Multi-Tenant Readiness

All entities have optional `store_id` field for future multi-store support.

## Decision Records

See `/docs/adr/` for Architecture Decision Records.
