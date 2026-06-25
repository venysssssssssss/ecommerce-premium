# FAST SHOPPING — Ecommerce Premium

Loja premium / plataforma FastShopping para celulares, acessórios, assistência técnica e demos SaaS multi-loja.

## O que existe aqui

- **API**: FastAPI, SQLAlchemy 2 async, Alembic, Pydantic v2, PostgreSQL 16.
- **Worker**: Arq + Redis para jobs assíncronos, notificações, outbox e indexação.
- **Storefront**: Next.js 14, TypeScript, TailwindCSS, templates Hangar/Obra/Bossa/custom.
- **Admin**: Next.js 14 SaaS admin, RBAC, catálogo, pedidos, estoque, billing e configurações.
- **Infra local**: Docker Compose, Caddy, Postgres, Redis, MinIO, Meilisearch, Mailpit, Prometheus, Grafana, Loki, Tempo.
- **Docs-as-code**: Markdown versionado + OpenAPI gerado + validação local/CI.

## Arquitetura rápida

```mermaid
flowchart LR
    browser[Browser / cliente] --> caddy[Caddy reverse proxy]
    caddy --> storefront[Next.js Storefront :3000]
    caddy --> admin[Next.js Admin :3001]
    caddy --> api[FastAPI :8000]
    api --> postgres[(PostgreSQL database fastshopping)]
    api --> redis[(Redis cache / queue)]
    api --> minio[(MinIO media)]
    api --> meili[(Meilisearch)]
    worker[Arq worker] --> redis
    worker --> postgres
    worker --> mailpit[Mailpit / providers]
```

Detalhes completos: [docs/architecture/overview.md](docs/architecture/overview.md).

## Pré-requisitos

- Docker + Docker Compose v2.
- Python 3.12.
- Node.js 20+ ou 22+ e npm 10+.
- `make`.

## Setup rápido do zero

```bash
git clone <repo-url> ecommerce-premium
cd ecommerce-premium
cp .env.example .env
make setup
```

`make setup` cria `apps/api/.venv` e instala dependências Python/Node. Se já existe `.env`, ele não sobrescreve.

## Passo a passo para migrar e seedar banco

Use este fluxo para preparar banco local com dados demo.

### 1. Subir dependências de dados

```bash
docker compose up -d postgres redis minio meilisearch mailpit
```

Verifique Postgres saudável:

```bash
docker compose ps postgres
```

### 2. Rodar migrations Alembic

```bash
make migrate
```

O banco local padrão é **`fastshopping`**; as tabelas são criadas no schema ativo do PostgreSQL (`public`, por padrão).

### 3. Resetar e seedar dados demo

```bash
make seed
```

`make seed` executa `reset-db-schema`, roda `alembic upgrade head`, carrega dados demo e reinicia `api`/`worker` se eles estiverem rodando via Docker Compose.

### 4. Conferir tabelas e lojas seedadas

```bash
docker exec fastshopping-postgres psql -U fastshopping -d fastshopping -c "\dt public.*"
docker exec fastshopping-postgres psql -U fastshopping -d fastshopping -c "select slug, name from stores order by slug;"
```

Lojas esperadas após seed:

- `fast-shopping` — loja principal.
- `demo-celulares-assistencia` — template Hangar.
- `demo-materiais-obra` — template Obra.
- `demo-bossa-presentes` — template Bossa.

### 5. Credenciais locais

| Superfície | URL | Usuário | Senha |
|---|---|---|---|
| Admin | http://localhost:3001/admin | `admin@fastshopping.com.br` | `Admin@2026!` |
| API Docs dev | http://localhost:8000/docs | n/a | n/a |
| Mailpit | http://localhost:8025 | n/a | n/a |
| MinIO Console | http://localhost:9051 | `minioadmin` | `minioadmin_secret_2026` |
| Grafana | http://localhost:3030 | `admin` | `admin` |

## Rodar aplicação

### Infra + apps por Docker

```bash
make dev-docker
```

### Infra por Docker, apps locais

```bash
make dev
```

URLs principais:

| Serviço | URL |
|---|---|
| Storefront | http://localhost:3000 |
| Admin | http://localhost:3001/admin |
| API | http://localhost:8000 |
| Swagger/OpenAPI dev | http://localhost:8000/docs |
| Mailpit | http://localhost:8025 |
| MinIO API | http://localhost:9050 |
| MinIO Console | http://localhost:9051 |
| Meilisearch | http://localhost:7700 |
| Prometheus | http://localhost:9090 |
| Grafana | http://localhost:3030 |
| Tempo | http://localhost:3200 |

## Validação local

```bash
make docs-check
apps/api/.venv/bin/python -m pytest apps/api/src/tests/unit/ -q --tb=short
npm run typecheck --workspace @fastshopping/storefront
npm test --workspace @fastshopping/storefront
npm run typecheck --workspace @fastshopping/admin
npm test --workspace @fastshopping/admin
```

## Docs do projeto

Comece por [docs/README.md](docs/README.md).

- API: [docs/api/overview.md](docs/api/overview.md)
- OpenAPI gerado: [docs/api/openapi.json](docs/api/openapi.json)
- Arquitetura: [docs/architecture/overview.md](docs/architecture/overview.md)
- Database: [docs/database/schema.md](docs/database/schema.md)
- Desenvolvimento: [docs/development/getting-started.md](docs/development/getting-started.md)
- Testes: [docs/development/testing.md](docs/development/testing.md)
- Contribuição: [docs/development/contributing.md](docs/development/contributing.md)
- QA: [docs/qa/strategy.md](docs/qa/strategy.md)
- Deploy produção: [docs/runbooks/production-deploy-checklist.md](docs/runbooks/production-deploy-checklist.md)

## Docs-as-code

```bash
make docs-generate   # gera docs/api/openapi.json
make docs-check      # gera OpenAPI + valida docs obrigatórias
```

Atualize docs junto com mudanças de API, schema, CI, seed, env ou arquitetura.

## Testes e cuidado com banco

- Testes unitários de API são seguros: `apps/api/.venv/bin/python -m pytest apps/api/src/tests/unit/`.
- Parte das fixtures de integração cria/dropa tabelas no banco configurado. Não rode integração contra banco local com dados que você quer preservar.
- Se o banco local sumir depois de testes, rode de novo:

```bash
make migrate
make seed
```

## Troubleshooting rápido

- **`relation "stores" does not exist`**: rode `make migrate` e confira o `DATABASE_URL` apontando para o banco local esperado.
- **Seed usa valores inesperados**: atualize `.env` a partir de `.env.example` ou sobrescreva `ADMIN_EMAIL`, `STORE_NAME` e `STORE_SLUG` no comando.
- **Admin não chama API**: confira `NEXT_PUBLIC_API_URL=http://localhost:8000/api/v1` em `apps/admin/.env` quando rodar fora do proxy.
- **OpenAPI ausente em produção**: esperado. `ENVIRONMENT=production` desabilita `/docs`, `/redoc`, `/openapi.json`.
- **`npm ci` dentro de app falha**: lockfile fica na raiz. Use `npm ci` na raiz e comandos `--workspace`.
- **`next lint` pede prompt**: CI não usa lint interativo; typecheck/test são gates atuais. ESLint hard gate deve vir com config versionada.

## Licença

MIT
