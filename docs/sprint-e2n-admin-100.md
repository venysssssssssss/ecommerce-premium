# Sprint E2N — Admin 100% + Plug-and-Play + Infinite Scale

> Painel admin é o control plane onde tudo começa. Esta sprint leva o admin a 100%
> funcional, torna a API verdadeiramente stateless (escala horizontal sem perda de
> performance), endurece segurança, e finaliza o brand FastShopping — identidade da
> plataforma **e** o gerenciador plug-and-play de templates de loja.

## Contexto

Hoje o admin está ~85% completo. O backend admin é abrangente (31 módulos em
`apps/api/src/api/v1/admin/`), mas vários fluxos de UI estão stub e há **bloqueadores de
escala horizontal** (estado de auth em memória) que impossibilitam "escalar
infinitamente". Esta sprint fecha todos os gaps funcionais do admin, deixa a API pronta
para N réplicas / cluster sem retrabalho, e centraliza o brand FastShopping.

### Decisões travadas
- **Escala:** Hardening de statelessness + manifests K8s. Compose roda no servidor
  dedicado hoje; cluster-ready quando precisar.
- **Brand:** Plataforma **e** templates (admin shell + gerenciador plug-and-play).
- **NF-e:** Stub limpo + camada de adapter (provider real pluga depois sem retrabalho).
- **Definição de 100%:** Todos os gaps funcionais são obrigatórios (avançado fica para depois).

### Estado atual (resumo da auditoria)
- Admin UI: 30+ rotas, maioria completa. Gaps: upload de mídia de produto, NF-e,
  reset de senha, painel de design-requests, import CSV em massa, SEO de produto,
  store switcher, live preview de tema.
- Backend admin: 31 módulos com CRUD completo (products, orders, media, bulk,
  custom_design, customers, users, roles, audit, lgpd, etc.).
- Templates: Hangar/Obra/Bossa/Custom com sistema de tokens completo
  (`packages/ui/src/themes/presets.ts`), injeção runtime via CSS vars, cache Redis 60s.
- Infra: docker-compose com api, worker (Arq), storefront, admin, Postgres, Redis,
  MinIO, Meilisearch, Caddy, Prometheus, Grafana, Loki, Tempo. Observabilidade pronta.
- **Bloqueadores de escala:** blacklist de token e reset tokens **em memória**;
  pool de DB hardcoded; sem manifests K8s; CSP com `unsafe-inline`.

---

## Workstream A — Statelessness & Escala (BLOQUEADOR, fazer primeiro)

Objetivo: qualquer réplica da API é intercambiável. Zero estado process-local.

| # | Tarefa | Arquivo |
|---|--------|---------|
| A1 | Revogação de token via Redis (substituir `_refresh_blacklist: set`, TTL = expiry); helper `revoke_jti`/`is_revoked` em módulo `auth_store` reusando o cliente Redis do rate limiter | `apps/api/src/api/v1/auth.py` |
| A2 | Reset tokens via Redis (`auth:reset:<token>`, TTL ~30min), substituir `_reset_tokens: dict` | `apps/api/src/api/v1/auth.py` |
| A3 | Pool de DB por env (`DB_POOL_SIZE`/`DB_MAX_OVERFLOW`, defaults 20/10, `pool_recycle`) | `apps/api/src/core/database.py`, `core/config.py` |
| A4 | Graceful shutdown (drenar requests em SIGTERM, fechar pool+Redis; preStop K8s) | `apps/api/src/main.py` |
| A5 | Manifests K8s: Deployment, Service, ConfigMap, Secret, HPA (target 70% CPU), PDB para api/admin/storefront/worker | `infra/k8s/*` (novo) |
| A6 | Runbook de scale-out: garantias stateless, migração alembic separada do rollout (zero-downtime), autoscale de worker | `docs/runbooks/scaling.md` (novo) |

**Verificação:** reiniciar 1 réplica no meio de uma sessão → revogação e reset
continuam válidos; load test confirma sem esgotamento de conexões.

---

## Workstream B — Endurecimento de Segurança

| # | Tarefa | Arquivo |
|---|--------|---------|
| B1 | Rate limit em login/refresh (por IP + por conta) via `RateLimiterRedis` | `apps/api/src/api/v1/auth.py` |
| B2 | Auditar revogações de token (logout/revoke → audit log existente) | `auth.py` + audit |
| B3 | Apertar CSP: remover `'unsafe-inline'` de scripts (nonce via middleware Next.js) | `infra/caddy/Caddyfile` |
| B4 | Validação de secrets cobre novas chaves Redis auth | `apps/api/src/core/production_checks.py` |

**Verificação:** brute-force bloqueado após threshold; CSP report-only antes de enforce;
boot de produção falha rápido com secrets default.

---

## Workstream C — Gaps Funcionais do Admin (o "100%")

Backend já existe — conectar UI. Cada item ganha E2E spec em `apps/admin/e2e/`.

| # | Tarefa | Arquivos |
|---|--------|----------|
| C1 | Upload de mídia de produto: conectar `DragDropUploader.tsx` (backend `media.py`/MinIO pronto); reorder de galeria + imagem por variante | `app/produtos/{novo,[id]}/page.tsx`, `components/products/DragDropUploader.tsx` |
| C2 | Campos SEO de produto (meta title/description/slug) no form | `app/produtos/{novo,[id]}/page.tsx`, `admin/products.py` |
| C3 | Import CSV em massa: upload + progresso + relatório de erro, via `bulk.py` | nova `app/produtos/importar/`, `admin/bulk.py` |
| C4 | Fluxo de reset de senha (depende de A2) | `app/login/{forgot,reset}/page.tsx`, `auth.py` |
| C5 | Painel admin de custom-design-requests (API já existe, falta UI) | nova `app/configuracoes/design-requests/`, `admin/custom_design.py` |
| C6 | Integrar multi-store switcher no header; validar scoping `X-Store-Slug`/tenant | `components/layout/StoreSwitcher.tsx`, `app/layout.tsx` |
| C7 | NF-e: interface `FiscalProvider` + adapter pluggável, botão mostra "pending provider" | `apps/api/src/domain/.../fiscal`, `components/orders/OrderDetailModal.tsx` |
| C8 | Finalizar página de impressão de pedido (recibo/picking) | `app/pedidos/print/page.tsx` |

**Verificação:** novos specs (media, import, reset, design-requests, store switch, NF-e
pending) verdes; os 9 specs existentes continuam verdes.

---

## Workstream D — Gerenciador Plug-and-Play de Templates (brand do tenant)

Sobre `app/configuracoes/aparencia/page.tsx` + `packages/ui/src/themes/presets.ts`.

| # | Tarefa |
|---|--------|
| D1 | Live preview: substituir save→reload por postMessage; editor envia mudanças de token ao iframe em tempo real (debounce), commit no Save |
| D2 | Upload de asset: logo + favicon (via `media.py`) em `Store.settings.theme`; storefront renderiza logo-imagem quando presente, fallback texto |
| D3 | Salvar/clonar presets custom (preset reutilizável, "clone from store", export/import JSON) |
| D4 | Contrast checker WCAG AA no editor de tokens (accent vs paper/ink) |

**Verificação:** editar tokens → preview atualiza ao vivo sem salvar; upload de logo →
aparece no storefront; clone de preset → nova loja herda; export/import round-trip.

---

## Workstream E — Identidade da Plataforma FastShopping

Centralizar o brand da própria plataforma (distinto dos temas de tenant).

| # | Tarefa | Arquivos |
|---|--------|----------|
| E1 | Fonte de verdade do brand (logo, tokens, escala tipográfica para admin shell/login/emails) | `packages/ui/src/brand/fastshopping.ts` (novo) |
| E2 | Aplicar brand no admin shell, sidebar, login, páginas 403/error, favicon/OG | `app/layout.tsx`, `app/login/page.tsx`, `app/403/page.tsx` |
| E3 | Layout base de email transacional FastShopping (slots de conteúdo do tenant dentro do chrome da plataforma) | `admin/message_templates.py` |
| E4 | Pass de a11y (aria-labels, focus states, navegação por teclado) — WCAG 2.1 AA | admin geral |

**Verificação:** snapshot visual do admin shell + login; emails renderizam com brand;
auditoria de a11y limpa.

---

## Sequenciamento

```
A (bloqueador) ──► B ──► C ┐
                           ├─ paralelo
                       D ──┤
                       E ──┘
```
Cada workstream entra atrás dos seus próprios E2E specs.

## Verificação end-to-end

1. Testes `apps/api` + novos testes de auth/Redis verdes.
2. Multi-réplica: `docker-compose up --scale api=2`; revogar token em uma, bloqueado nas duas.
3. E2E admin: `npx playwright test` em `apps/admin/e2e` — todos os specs (9 + novos) verdes.
4. Storefront intacto: suites existentes (storefront/visual) continuam verdes.
5. Manifests K8s válidos (`kubectl apply --dry-run=client`); HPA presente.
6. Brand: snapshot do admin shell + login; upload de logo do tenant reflete no storefront.

## Arquivos críticos

- `apps/api/src/api/v1/auth.py` — token/reset → Redis, rate limits (A, B)
- `apps/api/src/core/{database,config,production_checks}.py` — pool env, secrets (A, B)
- `apps/api/src/main.py` — graceful shutdown (A)
- `infra/k8s/*` (novo), `docs/runbooks/scaling.md` (novo), `infra/caddy/Caddyfile` (A, B)
- `apps/admin/src/app/produtos/{novo,[id]}/page.tsx` + `components/products/DragDropUploader.tsx` (C)
- `apps/admin/src/app/login/{forgot,reset}/page.tsx`, `app/configuracoes/{aparencia,design-requests}/page.tsx` (C, D)
- `apps/api/src/api/v1/admin/{media,bulk,custom_design,products,message_templates}.py` (C, D, E)
- `packages/ui/src/themes/presets.ts`, `packages/ui/src/brand/fastshopping.ts` (novo) (D, E)
- `apps/admin/e2e/*.spec.ts` — novos specs por fluxo
