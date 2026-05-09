# ADR-002: FastAPI + PostgreSQL

**Status**: Accepted
**Date**: 2026-05-09

## Context

Need a performant backend with async support, strong typing, and rich ecosystem.

## Decision

Use **FastAPI + SQLAlchemy 2.x + PostgreSQL 16 + asyncpg**.

- **FastAPI**: Async-native, Pydantic v2 integration, automatic OpenAPI docs, growing ecosystem
- **SQLAlchemy 2.x**: Mature ORM with async support via asyncpg driver
- **PostgreSQL**: Industry standard, rich feature set (JSONB, full-text search, extensions)

## Consequences

- **Positive**: Excellent performance with async IO
- **Positive**: Strong typing via Pydantic v2 + mypy
- **Positive**: Auto-generated API docs (Swagger + ReDoc)
- **Positive**: Alembic for schema migrations with async support
- **Negative**: Async ORM still has rough edges vs sync Django ORM
- **Negative**: Need to explicitly manage sessions and transaction boundaries

## Alternatives Considered

- **Django + DRF**: Rejected — sync-only ORM, heavier framework
- **Laravel (PHP)**: Rejected — team preferences, Python ecosystem preference
- **Go + standard library**: Rejected — faster development needed, Python better for this domain
