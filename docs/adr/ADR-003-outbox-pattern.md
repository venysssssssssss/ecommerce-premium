# ADR-003: Outbox Pattern for Async Events

**Status**: Accepted
**Date**: 2026-05-09

## Context

Critical operations (order creation, payment confirmation, status changes) must reliably trigger side effects (notifications, search indexing, inventory updates) without two-phase commits or distributed transactions.

## Decision

Use the **Transaction Outbox Pattern**:

1. In a single DB transaction: save domain changes + insert event into `outbox_events` table
2. A background worker (Arq) polls the outbox table every N seconds
3. Worker dispatches events to appropriate handlers
4. On failure: retry with exponential backoff, then move to dead-letter

## Consequences

- **Positive**: At-least-once delivery guarantees within same DB transaction
- **Positive**: No distributed transactions needed
- **Positive**: Handlers can be idempotent (via idempotency keys)
- **Negative**: Added latency between transaction and side effects (polling interval)
- **Negative**: Worker is a single point of failure for async processing

## Alternatives Considered

- **Change Data Capture (CDC) / Debezium**: Rejected — operational complexity too high
- **In-process events**: Rejected — no durability guarantee if process crashes
- **Message queue only**: Rejected — no transactional consistency with DB
