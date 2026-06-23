# Secrets & Configuration Flow

How secrets are sourced, validated, and rotated across dev, staging, and production.

## Principle

No real secret ever lives in git. `.env` is git-ignored; only `*.example` templates
are committed, and they carry placeholders (`change-me-*`, `__CHANGE_ME__`), never values.

`docker-compose.yml` declares the critical secrets as **required** variables — boot fails
with a clear message if they are unset:

```yaml
POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:?Set POSTGRES_PASSWORD in .env}
MINIO_ROOT_PASSWORD: ${MINIO_ROOT_PASSWORD:?Set MINIO_ROOT_PASSWORD in .env}
MEILI_MASTER_KEY: ${MEILI_MASTER_KEY:?Set MEILI_MASTER_KEY in .env}
API_SECRET_KEY: ${API_SECRET_KEY:?Set API_SECRET_KEY in .env}
GRAFANA_ADMIN_PASSWORD: ${GRAFANA_ADMIN_PASSWORD:?Set GRAFANA_ADMIN_PASSWORD in .env}
```

## Required secrets

| Variable | Used by | Generate |
|----------|---------|----------|
| `POSTGRES_PASSWORD` | postgres, api, worker | `openssl rand -base64 32` |
| `API_SECRET_KEY` | api (JWT/signing) | `python -c "import secrets; print(secrets.token_urlsafe(48))"` |
| `MINIO_ROOT_PASSWORD` | minio, api | `openssl rand -base64 32` |
| `MEILI_MASTER_KEY` | meilisearch, api, worker | `openssl rand -base64 32` |
| `GRAFANA_ADMIN_PASSWORD` | grafana | `openssl rand -base64 24` |

## Payment provider

`PAYMENT_PROVIDER` selects the global fallback rail:

- `fake` — dev/test only. **Refused at boot** in production/staging by
  `core/production_checks.py`.
- `stripe` — requires `STRIPE_SECRET_KEY` + `STRIPE_WEBHOOK_SECRET`.
- `mercado_pago` — requires `MERCADO_PAGO_ACCESS_TOKEN` + `MERCADO_PAGO_WEBHOOK_SECRET`.

Per-store checkout credentials are configured in Admin → Integrações and persisted in
the database (not `.env`); the factory resolves the real provider per store at runtime.

## Validation (fail-fast)

`core/production_checks.validate_production_settings()` runs on startup. When
`ENVIRONMENT in (production, staging)` it refuses to boot if any of these hold:

- `API_SECRET_KEY` is the dev default, a `change-me*` value, or under 32 chars
- `POSTGRES_PASSWORD` / `MINIO_ROOT_PASSWORD` / `MEILI_MASTER_KEY` still default
- `PAYMENT_PROVIDER=fake`, or the selected provider is missing its keys/webhook secret
- `REDIS_URL` points at localhost, or Redis has no auth password

## Flow per environment

1. **Dev** — copy `.env.example` → `.env`, keep local dev values. `fake` payment + Mailpit.
2. **Staging/Prod** — copy `.env.production.example` → `.env.production`, replace **every**
   placeholder with generated secrets, set `ENVIRONMENT=production`, choose a real
   `PAYMENT_PROVIDER`. Inject via your orchestrator's secret store (Docker/K8s secrets,
   SSM, Vault) — never bake into images.

## Rotation

Rotate by updating the secret in the orchestrator's store and restarting the consuming
service. `API_SECRET_KEY` rotation invalidates existing JWTs (forces re-login).
