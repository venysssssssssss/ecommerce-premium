# Thuram Cell — Ecommerce Premium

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

## Architecture

Clean/Hexagonal architecture. Domain layer has zero framework dependencies.
Ports & adapters pattern for all external services.

## License

MIT
