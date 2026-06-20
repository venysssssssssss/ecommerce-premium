# QA Strategy

## Objetivo

Manter confiança em ecommerce multi-tenant com API, storefront, admin, payments, worker e dados demo.

## Pirâmide de testes

```mermaid
flowchart TB
    e2e[E2E Playwright<br/>fluxos críticos]
    integration[API integration<br/>DB + app]
    unit[Unit tests<br/>domain, security, UI logic]
    static[Static checks<br/>typecheck, ruff, docs-check]

    static --> unit
    unit --> integration
    integration --> e2e
```

## Gates por área

| Área | Gate | Comando |
|---|---|---|
| Docs | OpenAPI + links + Mermaid fences | `make docs-check` |
| API | Ruff compatível | `apps/api/.venv/bin/python -m ruff check apps/api/src --exclude apps/api/src/tests --ignore E501,E701,UP042,B007,F841,E402,B904,I001,F401` |
| API | Unit tests | `apps/api/.venv/bin/python -m pytest apps/api/src/tests/unit/ -q --tb=short` |
| Storefront | TypeScript | `npm run typecheck --workspace @fastshopping/storefront` |
| Storefront | Vitest | `npm test --workspace @fastshopping/storefront` |
| Admin | TypeScript | `npm run typecheck --workspace @fastshopping/admin` |
| Admin | Vitest | `npm test --workspace @fastshopping/admin` |

## Fluxos críticos manuais/smoke

Após `make dev-docker`, validar:

1. Storefront abre em http://localhost:3000.
2. Admin abre em http://localhost:3001/admin.
3. Login admin funciona com seed.
4. Produto demo aparece em storefront.
5. Carrinho adiciona item.
6. Checkout cria pedido fake/pix conforme provider local.
7. Mailpit recebe mensagem quando fluxo dispara email.
8. API `/health` responde.

## Visual/a11y

Specs e snapshots Sprint 11 ficam em `tests/e2e/sprint11-visual-a11y.spec.ts` e snapshots irmãos.

Quando alterar template/storefront:

- rode smoke visual local;
- compare snapshots intencionalmente;
- documente baseline em [s11-visual-a11y-lighthouse.md](s11-visual-a11y-lighthouse.md) se mudar padrão.

## Dados de QA

Seed cria lojas por segmento para validar multi-template:

- Hangar: `demo-celulares-assistencia`.
- Obra: `demo-materiais-obra`.
- Bossa: `demo-bossa-presentes`.

Use essas lojas para smoke manual e E2E de apresentação.

## Riscos conhecidos

- Testes de integração podem dropar tabelas do banco configurado.
- `next lint` ainda não é gate porque não há config ESLint versionada nos apps.
- Full `ruff check apps/api/` e `ruff format --check apps/api/` expõem dívida histórica; usar política CI atual até PR dedicado.
