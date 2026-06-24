# Incident Response Runbook — Thuram Cell

> Companion to `production-deploy-checklist.md` (§6 has rollback). This covers
> detection → triage → mitigation for production incidents. Keep it short; act fast.

## Severity

| Sev | Meaning | Examples | Target response |
|-----|---------|----------|-----------------|
| **SEV1** | Revenue/checkout down, data loss risk | Payments failing, DB unreachable, site 5xx | Immediate, all-hands |
| **SEV2** | Degraded, no money lost yet | Worker queue stalled, search down, high latency | < 30 min |
| **SEV3** | Minor / cosmetic | Single template glitch, non-critical alert | Next business day |

## First response (any SEV)

1. **Acknowledge** the alert; declare severity in the incident channel.
2. **Assess blast radius** — one store or all tenants? One endpoint or global?
   - `GET /health/deep` → which dependency is red (db / redis / meilisearch).
   - `GET /ready` → 200 means the API can serve; 503 means DB is down.
   - Grafana: error rate, p95 latency, worker queue depth, payment failures.
3. **Mitigate before root-cause.** Restore service first, investigate after.
4. **Rollback if a deploy is the suspect** — see `production-deploy-checklist.md` §6
   (redeploy prior image tag; `alembic downgrade` only if a migration is the cause).

## Common incidents

### Payments failing (SEV1)
- Check provider status (Stripe / Mercado Pago dashboards) — outage vs our bug.
- Verify `STRIPE_WEBHOOK_SECRET` / `MERCADO_PAGO_WEBHOOK_SECRET` match the provider.
- Webhook 4xx loop → inspect `webhook_deliveries` log; retry via
  `POST /api/v1/admin/integrations/webhooks/deliveries/{id}/retry`.
- Orders stuck unpaid but charged → reconcile from provider dashboard; do **not**
  double-capture. Idempotency keys (Redis, 48h TTL) protect replays.

### Database down / unreachable (SEV1)
- `GET /ready` returns 503. Check managed-DB status + connection count (pool exhaustion).
- Failover to replica/standby per provider; update `DATABASE_URL` secret, roll pods.
- If corruption: restore latest good dump (`production-deploy-checklist.md` §5).

### Redis down (SEV2→SEV1)
- Rate limiting, idempotency, and queue depend on it. API degrades, not dies.
- Restart/failover Redis; pods reconnect automatically. Watch for duplicate
  webhook/payment processing during the gap (idempotency keys lost if Redis flushed).

### Worker queue stalled (SEV2)
- Notifications/dunning/search-index lag. Check arq worker pods are `Running`.
- Inspect queue depth metric; scale worker replicas or restart stuck workers.
- Cron jobs (e.g. `suspend_overdue_accounts`) missed → safe to re-run; idempotent.

### High error rate / latency (SEV1/2)
- Correlate with last deploy → rollback if it lines up.
- Check DB slow queries + pool saturation; check upstream provider latency.
- Rate-limit a hot abusive client if a single IP is the cause.

### TLS / domain issues (SEV2)
- Caddy on-demand TLS: confirm `/api/v1/public/domains/check` answers 200 for the domain.
- Cert not issuing → DNS A/AAAA wrong, or port 80/443 blocked, or rate-limited by CA.

## After mitigation

- Confirm recovery: `GET /health/deep` all `ok`, error rate back to baseline,
  one real test purchase (PIX) reaches a `paid` order.
- Write a short post-mortem: timeline, root cause, what fixed it, follow-ups.
- File action items (the real fix often differs from the mitigation).

## Quick reference

| Check | Where |
|-------|-------|
| Dependency health | `GET /health/deep` |
| Readiness (DB) | `GET /ready` |
| Metrics (token-protected) | `GET /metrics` (`Authorization: Bearer $METRICS_TOKEN`) |
| Webhook delivery log | `GET /api/v1/admin/integrations/webhooks/{id}/deliveries` |
| Rollback | `production-deploy-checklist.md` §6 |
| Backup/restore | `production-deploy-checklist.md` §5 + `scripts/backup.sh` |
| Scaling | `scaling.md` |
