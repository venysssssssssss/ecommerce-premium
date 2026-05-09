# Getting Started — Thuram Cell

## Prerequisites

- Docker & Docker Compose v2+
- Python 3.12+
- Node.js 20+
- Make

## Quick Start

```bash
# 1. Clone and enter
cd thuram-cell-commerce

# 2. Setup
make setup

# 3. Start all services
make dev-docker

# 4. Run migrations
make migrate

# 5. Seed sample data
make seed

# 6. Open in browser
# Storefront: http://localhost:3000
# Admin Panel: http://localhost:3001
# API Docs:    http://localhost:8000/docs
```

## Development Mode (without Docker for apps)

```bash
# Start infrastructure only
docker compose up -d postgres redis minio meilisearch mailpit

# Terminal 1: API
cd apps/api && .venv/bin/activate && uvicorn src.main:app --reload

# Terminal 2: Storefront
cd apps/storefront && npm run dev

# Terminal 3: Admin
cd apps/admin && npm run dev
```

## Default Credentials

| Service | URL | User | Password |
|---------|-----|------|----------|
| Admin Panel | http://localhost:3001 | admin@thuramcell.com.br | Admin@2026! |
| MinIO Console | http://localhost:9001 | minioadmin | minioadmin_secret_2026 |
| Grafana | http://localhost:3000 (grafana) | admin | admin |
| Mailpit | http://localhost:8025 | - | - |

## Active Coupons (after seed)

- `THURAM10` — 10% OFF primeira compra (min R$50)
- `FRETEGRATIS` — Frete grátis acima de R$200
- `CELULAR15` — 15% OFF em celulares
- `THURAM5` — 5% OFF em acessórios
