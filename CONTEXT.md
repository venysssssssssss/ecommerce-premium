# Thuram Cell — Session Context

## Current Task
Fase 1 — Foundation: monorepo, Docker Compose, backend scaffold, frontend scaffold

## Key Decisions
- Headless commerce: FastAPI backend + Next.js storefront + Next.js admin
- Hexagonal architecture: domain layer zero framework dependencies
- Outbox pattern for async events (notifications, search indexing)
- Arq (Redis-based) for background workers — lighter than Celery

## Next Steps
- Complete frontend storefront + admin (agent building in background)
- Fase 2 — Vertical Slice: admin create product → storefront → cart → checkout → order → stock
- Write initial tests (unit + integration)
- Run E2E flow manually
