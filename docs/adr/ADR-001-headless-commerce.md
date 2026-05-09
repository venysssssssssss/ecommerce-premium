# ADR-001: Headless Commerce Architecture

**Status**: Accepted
**Date**: 2026-05-09

## Context

Need to build a complete ecommerce platform. The system must serve both a storefront and admin panel, with the option to add mobile apps and other frontends later.

## Decision

Use **headless commerce** architecture:
- Backend serves API only (FastAPI, REST + OpenAPI)
- Frontend (Next.js) consumes API
- Admin panel is a separate Next.js app consuming the same API

## Consequences

- **Positive**: Frontend and backend can evolve independently
- **Positive**: API can serve mobile apps, PWA, and third-party integrations
- **Positive**: OpenAPI spec enables automatic type generation (TypeScript)
- **Negative**: Added complexity vs server-rendered monolith
- **Negative**: Need CORS, authentication tokens, and client-side state management

## Alternatives Considered

- **Monolith with Django SSR**: Rejected — harder to add mobile/headless clients
- **Microservices**: Rejected — premature for current scale; monorepo with modular backend is sufficient
