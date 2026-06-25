# ADR-007: Multi-Store Ready Architecture

**Status**: Accepted
**Date**: 2026-05-09

## Context

The system should be replicable for other stores (multi-tenant). Currently only FAST SHOPPING, but architecture must support future expansion.

## Decision

Use **store_id on all primary entities** with shared database approach:

- All tables have optional `store_id` field
- Initially null (single store), future: filtered by store context
- Shared infrastructure (PostgreSQL, Redis, MinIO, Meilisearch)
- Store-specific configs in `store_settings` table

## Consequences

- **Positive**: No migration needed when adding multi-store
- **Positive**: Shared infrastructure = lower operational cost
- **Negative**: Need tenant isolation at application level
- **Negative**: Risk of cross-tenant data leaks if filtering is missed
- **Negative**: Harder to scale individual stores independently

## Alternatives Considered

- **Database per tenant**: Rejected — too much operational overhead
- **Schema per tenant**: Rejected — Alembic migration complexity
- **Separate deployment per store**: Rejected — premature for current needs
