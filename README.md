# Thuram Cell — Ecommerce Premium
# pudim e pizza de bacon com frango é bom
**Loja premium de celulares, acessórios e assistência técnica.**

## Stack

- **Backend**: Python 3.12 + FastAPI + SQLAlchemy 2 + Alembic + Pydantic v2
- **Worker**: Arq + Redis
- **Frontend**: Next.js 14 + TypeScript + TailwindCSS + shadcn/ui
- **Database**: PostgreSQL 16
- **Cache**: Redis 7
- **Storage**: MinIO (S3-compatible)
- **Search**: Meilisearch
- **Proxy**: Caddy
- **Observability**: Prometheus + Grafana + Loki + Tempo
- **Email (dev)**: Mailpit

## Quick Start

```bash
make setup      # Create .env, install deps, init git
make dev        # Start all services
make migrate    # Run database migrations
make seed       # Seed sample/demo data (inclui 3 lojas Sprint 11)
make test       # Run all tests
make e2e        # Run E2E tests
make lint       # Lint all code
make format     # Format all code
make down       # Stop all services
make logs       # Tail all logs
```

## Demo stores

O seed local cria três lojas brasileiras para demo comercial: `demo-celulares-assistencia` (Hangar), `demo-materiais-obra` (Obra) e `demo-bossa-presentes` (Bossa). Veja o roteiro em [`docs/runbooks/sprint11-demo-stores.md`](docs/runbooks/sprint11-demo-stores.md).

## Services

| Service      | URL                           |
|-------------|-------------------------------|
| Storefront   | http://localhost:3000         |
| Admin Panel  | http://localhost:3001         |
| API Docs     | http://localhost:8000/docs    |
| Mailpit      | http://localhost:8025         |
| MinIO Console| http://localhost:9001         |
| Meilisearch  | http://localhost:7700         |
| Prometheus   | http://localhost:9090         |
| Grafana      | http://localhost:3000 (grafana)|
| Jaeger/Tempo | http://localhost:3200         |

## Project Structure

```
thuram-cell/
├── apps/
│   ├── api/          # FastAPI backend
│   ├── worker/       # Arq async worker
│   ├── storefront/   # Next.js storefront
│   └── admin/        # Next.js admin panel
├── packages/          # Shared TypeScript packages
├── infra/             # Infrastructure configs
├── docs/              # Documentation
├── tests/             # E2E & load tests
└── scripts/           # Utility scripts
```

## Prerequisites

- Docker + Docker Compose
- Node.js 20+ and npm 10+ (for running apps/tests outside Docker)
- Python 3.12 + `uv`/`pip` (for the API outside Docker)
- `make`

## Setup from zero (<30 min)

```bash
git clone <repo> && cd ecommerce-premium
cp .env.example .env                 # adjust secrets for non-local use
make setup                           # install workspace deps + python venv
make dev                             # bring up postgres, redis, minio, meili, caddy, apps
make migrate                         # alembic upgrade head
make seed                            # admin + thuram-cell store + 3 demo stores
```

Then open:
- Storefront → http://localhost:3000
- Admin → http://localhost:3001/admin  (login `admin@thuramcell.com.br` / `Admin@2026!`)
- API docs → http://localhost:8000/docs

## Architecture

Clean/Hexagonal architecture. Domain layer has zero framework dependencies.
Ports & adapters pattern for all external services.

```
Browser ──▶ Caddy (TLS, security headers, routing)
              ├─ /api/*   ─▶ FastAPI (apps/api)      ─▶ PostgreSQL · Redis · MinIO · Meilisearch
              ├─ /admin/* ─▶ Next.js admin (3001)
              └─ /*       ─▶ Next.js storefront (3000)
            Arq worker ─▶ Redis queue (async jobs: emails, search index, outbox)
            Observability: Prometheus (/metrics) · Grafana · Loki · Tempo · Sentry (opt-in)
```

- **Multi-tenant**: every request is scoped by `X-Store-Slug` (storefront) / tenant membership (admin).
  App tables live in the Postgres schema **`thuram`** (not `public`).
- **Theme engine**: store settings (`template` + tokens) resolved SSR and injected as CSS custom
  properties — Hangar / Obra / Bossa verticals + `custom`.
- **Payments**: provider abstraction (`fake` | `mercado_pago` | `stripe`); PIX QR native via MercadoPago.

## Testing

```bash
make test                # API (pytest) + admin + storefront unit suites
make e2e                 # Playwright: storefront (tests/e2e) + admin (apps/admin/e2e)
```

Storefront E2E reuses a running :3000; admin E2E reuses :3001 when `CI=1`. Both need the API
seeded. See **Troubleshooting** for the pytest/E2E DB ordering.

## Deploy

Production deploy steps, `.env.production` template, and backup are in
[`docs/runbooks/production-deploy-checklist.md`](docs/runbooks/production-deploy-checklist.md).

Quick path: set real secrets in `.env.production`, `ENVIRONMENT=production` (disables `/docs`,
enables fail-fast secret validation), point Caddy at your domain (on-demand TLS), then
`docker compose --env-file .env.production up -d` → `make migrate` → seed only the real tenant.

## Troubleshooting

- **`relation "stores" does not exist` / empty data**: tables are in schema `thuram`. Check with
  `psql -c "\dt thuram.*"`, not `public`. Re-run `make migrate && make seed`.
- **`pytest` wipes local data**: the API test suite shares the `thuram_cell` DB and drops tables on
  teardown. Re-run `alembic upgrade head` + `make seed` before E2E.
- **Alembic `ModuleNotFoundError: apps`**: run from `apps/api` with
  `PYTHONPATH=<repo root>` and `DATABASE_URL` exported.
- **Admin API calls fail in browser**: set `NEXT_PUBLIC_API_URL=http://localhost:8000/api/v1`.

## License

MIT
