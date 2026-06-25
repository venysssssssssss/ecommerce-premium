# Production Deploy Checklist — FAST SHOPPING

> Goal: a repeatable, safe go-live. Work top to bottom; do not skip the pre-flight.

## 1. Pre-flight (secrets & config)

- [ ] `cp .env.production.example .env.production` and replace **every** `__CHANGE_ME__`.
- [ ] `API_SECRET_KEY` ≥ 32 chars, random (`python -c "import secrets; print(secrets.token_urlsafe(48))"`).
- [ ] Strong `POSTGRES_PASSWORD`, `MINIO_ROOT_PASSWORD`, `MEILI_MASTER_KEY`, `ADMIN_PASSWORD`.
- [ ] `ENVIRONMENT=production` → disables `/docs`, `/redoc`, `/openapi.json`; enables fail-fast
      secret validation (`core/production_checks.validate_production_settings`).
- [ ] `API_CORS_ORIGINS` lists only real HTTPS origins (no `localhost`).
- [ ] `API_DEBUG=false`, `MINIO_USE_SSL=true`, `MINIO_PUBLIC_URL` = CDN/HTTPS.
- [ ] Payment provider set (`mercado_pago` | `stripe`) with live keys + webhook secrets.
- [ ] `METRICS_TOKEN` set (random, ≥ 16 chars) — required in prod; protects `/metrics` from
      anonymous scraping. Configure Prometheus with `Authorization: Bearer $METRICS_TOKEN`.
- [ ] (Optional) `SENTRY_DSN` / `NEXT_PUBLIC_SENTRY_DSN` set; `SENTRY_AUTH_TOKEN` for source-map upload.

## 2. Infrastructure

- [ ] DNS A/AAAA records point storefront + admin domains at the host running Caddy.
- [ ] Ports 80/443 open; Caddy on-demand TLS reachable (`/api/v1/public/domains/check` answers).
- [ ] Security headers verified after boot: `curl -I https://<domain>` shows CSP, HSTS,
      X-Content-Type-Options, Referrer-Policy, Permissions-Policy, `X-Frame-Options: SAMEORIGIN`.
- [ ] Persistent volumes provisioned & backed up: `postgres`, `minio`, `caddy_data`.

## 3. Bring up

```bash
docker compose --env-file .env.production up -d --build
docker compose ps                      # all healthy
make migrate                           # alembic upgrade head (PYTHONPATH + DATABASE_URL)
# Seed ONLY the real tenant — do not run the demo seed in production:
docker compose exec api python -m src.scripts.seed --tenant-only   # or your prod seed path
```

## 4. Smoke test (post-deploy)

- [ ] `GET /health/deep` → all dependencies `ok` (db, redis, meilisearch).
- [ ] `GET /ready` → 200.
- [ ] Storefront home + a PDP render with the real store theme.
- [ ] Admin login works; dashboard loads.
- [ ] One end-to-end test purchase (PIX) reaches an order in admin.
- [ ] `/metrics` scraped by Prometheus; Grafana dashboards populated.
- [ ] Trigger a test error → appears in Sentry (if DSN configured).

## 5. Backups & DR

- [ ] Schedule `./scripts/backup.sh /var/backups/fastshopping` via cron (daily).
- [ ] Verify a restore at least once into a scratch DB:
      `pg_restore -U fastshopping -d fastshopping_restore_test --clean < <dump>`.
- [ ] Off-host copy of backups (object storage / different region).

## 6. Rollback

- [ ] Tag the released image; keep the previous tag available.
- [ ] `docker compose --env-file .env.production up -d` with the prior image tag.
- [ ] DB: restore latest good dump; `alembic downgrade` only if a migration is the cause.

---

### Notes
- App tables live in Postgres schema **`fastshopping`** — backup/restore covers the whole DB so this is
  transparent, but ad-hoc queries must target the configured database/schema used by `DATABASE_URL`.
- Compose mounts `infra/caddy/Caddyfile` (the `.json` variant is not used).
