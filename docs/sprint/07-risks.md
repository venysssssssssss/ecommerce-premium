# 07 — Riscos & Mitigação

| # | Risco | Prob. | Impacto | Mitigação |
|---|-------|-------|---------|-----------|
| R1 | Multi-tenant: vazamento entre lojas (filtro `store_id` esquecido) | M | Alto | Dep comum `require_store` em todos os routers; testes RBAC matriz; query SQL audit em CI grep `select_*from.*where.*store_id` |
| R2 | Migrações Alembic conflitantes (003 e 004 já adicionadas) | M | Médio | `alembic upgrade head` em DB limpo no CI; revisão obrigatória de cabeça única |
| R3 | Upload de imagens estoura disco/dev | M | Médio | Limite 5 MB/arquivo, 10 imgs/produto, storage path configurável + cleanup orphan job |
| R4 | TanStack cache não invalida entre lojas | M | Alto | Helper `useTenantQueryKey` injeta `store_slug` em queryKey; teste E2E switch |
| R5 | Bulk import CSV malformado quebra tudo | A | Médio | Dry-run obrigatório; relatório linha-a-linha; transação por lote |
| R6 | Gateway pagamento/refund stub gera expectativa falsa | M | Médio | UI marca "modo simulação"; flag `payments.enabled=false` |
| R7 | a11y regressão silenciosa | M | Baixo | axe-core no Playwright em smoke |
| R8 | Performance dashboard com muitos pedidos | M | Médio | Agregações no SQL (materialized view ou cache Redis 60s) |
| R9 | LGPD: anonimização parcial deixa PII em logs | B | Alto | Helper único `anonymize_user(user_id)` cobre todas as tabelas + audit |
| R10 | Tempo apertado em 3 sprints | A | Médio | Polimento (Épico N) é P2; pode escapar para sprint 4 sem bloquear release piloto |

## Plano B

Se atrasar Sprint 2, mover G3 (preview promo) e F4 (refund stub) para Sprint 3 e cortar N5 (atalhos).

## Critério de Go/No-Go Release Piloto

- Sprint 1 + Sprint 2 100% DONE.
- Sprint 3: itens P0/P1 DONE; polimento N pode ficar pendente.
- E2E críticos (login, criar produto, pedido status, switch loja) verdes.
- Sem CVE high/critical em `npm audit` / `pip-audit`.
