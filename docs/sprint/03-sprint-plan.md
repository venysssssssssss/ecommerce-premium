# 03 — Plano de Sprint

Capacidade: 1 dev sênior full-stack, 3 sprints × 5 dias úteis = 15 dias. ~45 pontos por sprint.

## Sprint 1 — Núcleo Operacional (P0 catálogo + pedidos)

**Meta:** admin opera catálogo e pedidos sem fricção.

| Dia | Tarefas |
|-----|---------|
| D1 | M1+M2 store switcher · L1+L4 lista membros + gate UI · A2 filtro período dashboard |
| D2 | B1 listagem produtos (filtros+paginação) · B6 duplicar |
| D3 | B2 form criar produto (Zod, slug, SEO) · B4 upload imagens |
| D4 | B3 editor produto (abas) · B7 histórico |
| D5 | F1 lista pedidos · F2 detalhe · F3 status+timeline · QA sprint |

**Entregáveis:** produtos CRUD completo + pedidos visualização e mudança de status + multi-tenant funcional.

**Saída:** PR `sprint-1-core` mergeado, demo gravada, todo.md atualizado.

## Sprint 2 — Catálogo Estendido & Operação Avançada

**Meta:** estoque, categorias, marcas, promoções, bulk.

| Dia | Tarefas |
|-----|---------|
| D6 | C1+C2+C3 categorias árvore + CRUD |
| D7 | D1+D2+D3 marcas + logo · E1+E2 estoque lista+ajuste |
| D8 | E3+E4 movimentos + alertas · F4 refund stub · F5 export · F6 reenvio e-mail |
| D9 | G1+G2 promoções + cupons · G3 preview |
| D10 | B5 bulk produtos (export/import CSV) · QA sprint |

**Entregáveis:** operação completa de catálogo, estoque, pedidos avançado, promoções/cupons.

## Sprint 3 — Clientes, Reviews, Config, Auditoria, Polimento

**Meta:** ciclo SaaS completo + UX final.

| Dia | Tarefas |
|-----|---------|
| D11 | H1+H2+H3 endpoint + tela clientes + LGPD |
| D12 | I1+I2 reviews moderação · K1+K2 auditoria filtros+diff · K3 LGPD requests |
| D13 | J1+J2+J3 settings loja/pagamento/frete |
| D14 | J4+J5 e-mail+integrações · L2+L3 convite/role |
| D15 | N1..N5 polimento (skeletons, empty, toasts, a11y, atalhos) · QA final · regressão E2E |

**Entregáveis:** admin SaaS pronto para produção piloto.

## Cadência

- Daily 15min, retro no D5/D10/D15.
- PR por história, review obrigatório.
- CI: ruff + mypy + tsc + vitest + pytest + playwright headless smoke a cada PR.
