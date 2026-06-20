# Testing Guide

## Regra geral

Valide primeiro o caminho alterado. Depois rode gates maiores.

## Backend API

Unit tests seguros:

```bash
apps/api/.venv/bin/python -m pytest apps/api/src/tests/unit/ -q --tb=short
```

Arquivo específico:

```bash
apps/api/.venv/bin/python -m pytest apps/api/src/tests/unit/test_security.py -q --tb=short
```

Integração:

```bash
apps/api/.venv/bin/python -m pytest apps/api/src/tests/integration/ -q --tb=short
```

Atenção: fixtures de integração podem criar/dropar tabelas no banco configurado. Não use banco local com dados importantes.

## Frontend Storefront

```bash
npm run typecheck --workspace @fastshopping/storefront
npm test --workspace @fastshopping/storefront
```

## Frontend Admin

```bash
npm run typecheck --workspace @fastshopping/admin
npm test --workspace @fastshopping/admin
```

## E2E Playwright

Storefront specs ficam em `tests/e2e/`.

Admin specs ficam em:

- `apps/admin/e2e/`
- `tests/e2e/admin/`

Fluxo mínimo atual do Makefile:

```bash
make test-e2e
```

Esse alvo sobe Docker e roda seleção de login admin.

## Docs

```bash
make docs-check
```

Isto gera `docs/api/openapi.json` e valida docs obrigatórias.

## CI gates atuais

| Gate | Comando local equivalente |
|---|---|
| Docs | `make docs-check` |
| API lint compatível | `apps/api/.venv/bin/python -m ruff check apps/api/src --exclude apps/api/src/tests --ignore E501,E701,UP042,B007,F841,E402,B904,I001,F401` |
| API unit | `apps/api/.venv/bin/python -m pytest apps/api/src/tests/unit/ -q --tb=short` |
| Storefront typecheck | `npm run typecheck --workspace @fastshopping/storefront` |
| Storefront tests | `npm test --workspace @fastshopping/storefront` |
| Admin typecheck | `npm run typecheck --workspace @fastshopping/admin` |
| Admin tests | `npm test --workspace @fastshopping/admin` |

## Não usar ainda como gate CI

- `npm run lint` em admin/storefront: chama `next lint` e abre prompt se ESLint config não existir.
- `ruff format --check apps/api/`: dívida histórica de formatação ainda grande.
- `ruff check apps/api/` sem ignores: dívida histórica em migrations/tests e linhas longas.

Esses gates podem ser endurecidos depois de PR dedicado de lint/format.
