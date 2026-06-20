# Getting Started

Guia para dev novo subir ambiente local e contribuir sem quebrar contratos do projeto.

## 1. Instalar pré-requisitos

- Docker + Docker Compose v2.
- Python 3.12.
- Node.js 20+ ou 22+.
- npm 10+.
- `make`.

## 2. Clonar e configurar env

```bash
git clone <repo-url> ecommerce-premium
cd ecommerce-premium
cp .env.example .env
cp apps/storefront/.env.example apps/storefront/.env.local 2>/dev/null || true
cp apps/admin/.env.example apps/admin/.env.local 2>/dev/null || true
```

Não commite `.env`, `.env.local`, secrets reais ou dumps.

## 3. Instalar dependências

```bash
make setup
```

Isto cria `apps/api/.venv` e instala dependências Python/Node.

## 4. Subir serviços de dados

```bash
docker compose up -d postgres redis minio meilisearch mailpit
```

Verifique:

```bash
docker compose ps
```

## 5. Migrar e seedar banco

```bash
make migrate
make seed
```

Seed esperado:

- admin `admin@fastshopping.com.br` / `Admin@2026!`;
- loja principal `fast-shopping`;
- três lojas demo: celulares/assistência, obra, bossa.

## 6. Rodar apps

Opção Docker full:

```bash
make dev-docker
```

Opção local com infra Docker:

```bash
make dev
```

URLs:

- Storefront: http://localhost:3000
- Admin: http://localhost:3001/admin
- API docs dev: http://localhost:8000/docs
- Mailpit: http://localhost:8025
- MinIO Console: http://localhost:9051

## 7. Comandos diários

```bash
make docs-check
make lint
apps/api/.venv/bin/python -m pytest apps/api/src/tests/unit/ -q --tb=short
npm run typecheck --workspace @fastshopping/storefront
npm test --workspace @fastshopping/storefront
npm run typecheck --workspace @fastshopping/admin
npm test --workspace @fastshopping/admin
```

## Estrutura do repo

```text
apps/
  api/                 FastAPI backend, Alembic, worker settings
  storefront/          Next.js storefront público
  admin/               Next.js admin SaaS
packages/
  types/               Tipos TypeScript compartilhados
  ui/                  Componentes compartilhados
  config/              Configs TS/ESLint compartilháveis
infra/                 Compose, Caddy, K8s, observability, Postgres init
docs/                  Docs-as-code
scripts/               Scripts de operação/docs
```

## Variáveis importantes

| Variável | Uso local |
|---|---|
| `DATABASE_URL` | API asyncpg para Postgres |
| `REDIS_URL` | rate limit/cache default |
| `REDIS_QUEUE_URL` | worker Arq |
| `MINIO_ENDPOINT` | storage S3-compatible |
| `MEILI_HOST` | busca |
| `API_SECRET_KEY` | assinatura JWT |
| `ENVIRONMENT` | `development`, `test`, `staging`, `production` |
| `NEXT_PUBLIC_API_URL` | frontend/admin chamando API fora do proxy |

## Troubleshooting

### `npm ci` falha dentro de `apps/admin` ou `apps/storefront`

O lockfile npm fica na raiz. Use:

```bash
npm ci
npm run typecheck --workspace @fastshopping/admin
```

### `relation "stores" does not exist`

Tabelas ficam no schema ativo do banco; no setup padrão, `public.*` dentro do database `fastshopping`.

```bash
docker exec fastshopping-postgres psql -U fastshopping -d fastshopping -c "\dt public.*"
```

### API docs somem

Se `ENVIRONMENT=production`, isto é esperado. Produção desabilita docs públicas.

### Testes derrubaram dados locais

Recrie:

```bash
make migrate
make seed
```
