# Sprint Admin Ecommerce — Funcionalidades Completas

Objetivo: garantir que todas as telas do admin (Dashboard, Produtos, Categorias, Marcas, Estoque, Pedidos, Promoções, Cupons, Clientes, Reviews, Mídia, Configurações, Auditoria, LGPD, Usuários, Lojas) funcionam ponta-a-ponta com backend, autenticação RBAC multi-tenant e integração com storefront.

## Estrutura

| Doc | Conteúdo |
|-----|----------|
| [01-scope.md](01-scope.md) | Escopo, telas, endpoints, lacunas atuais |
| [02-backlog.md](02-backlog.md) | Backlog de épicos e histórias (priorizado) |
| [03-sprint-plan.md](03-sprint-plan.md) | Plano 3 sprints × 1 semana, daily breakdown |
| [04-acceptance.md](04-acceptance.md) | Critérios de aceite por tela |
| [05-test-plan.md](05-test-plan.md) | Plano de testes (unit, integração, E2E) |
| [06-definition-of-done.md](06-definition-of-done.md) | DoD por história |
| [07-risks.md](07-risks.md) | Riscos e mitigação |

## Princípios

- Stack atual: FastAPI + SQLAlchemy + Alembic, Next.js 14 (App Router) + TanStack Query, Postgres, Redis, Caddy.
- RBAC multi-tenant: `require_store` + `require_permission`, header `X-Store-Slug`.
- Sem retrabalho: aproveitar endpoints existentes em `apps/api/src/api/v1/admin/*`.
- Minimal diff, root cause, SOLID.
- Lighthouse a11y ≥ 90, p95 API < 300ms em listagens.
