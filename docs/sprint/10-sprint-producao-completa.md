# Sprint 10 — Produção Completa: Admin + Storefront + Plataforma

> **Objetivo:** Entregar aplicação **100% pronta para venda SaaS** — admin impecável, storefront excelente, API segura, billing real, go-live com observabilidade.
> **Versão alvo:** `v1.0.0`
> **Duração estimada:** 28–35 dias úteis (~6–7 semanas)
> **Equipe sugerida:** 1 full-stack sênior + 1 frontend (opcional semanas 4–6)
> **Pré-requisito:** Sprints 1–4 (admin UI) + Sprint 9 (RBAC/tenant/Stripe backend parcial)

---

## 0. Linha de base (estado atual — maio/2026)

### Admin (`apps/admin`) — ~85% funcional, ~70% produção

| Área | Status | Gap principal |
|------|:------:|---------------|
| 26 rotas UI | ✅ | Algumas ainda sem padrão loading/erro/vazio em todas |
| RBAC 7 roles + RouteGuard | ✅ Sprint 9 | Matriz permissões UI ainda não 100% API-backed |
| Auth refresh + `/me` | ✅ Sprint 9 | Email transacional real pendente |
| Multi-tenant StoreSwitcher | ✅ Sprint 9 | Domínio custom por loja não existe |
| Stripe billing API | ✅ Sprint 9 | **Tab Billing no frontend não ligada** |
| Webhooks/API keys API | ✅ Sprint 9 | **Página Integrações ainda localStorage** |
| Notificações API | ✅ Sprint 9 | **Página Notificações ainda localStorage** |
| Histórico produto API | ✅ Sprint 9 | Depende de audit log em writes |
| Convite equipe API | ✅ Sprint 9 | Fluxo aceitar convite + email real |
| E2E Playwright | ⚠️ 6 specs | Faltam billing, invite, mobile, RBAC completo |
| Testes Vitest | ✅ 275 | Cobertura de páginas ainda baixa |
| CI | ⚠️ Parcial | Falta Lighthouse gate + E2E em pipeline |
| Observabilidade | ❌ | Sentry, alertas, dashboards |

### Storefront (`apps/storefront`) — ~55% funcional, ~40% produção

| Área | Status | Gap principal |
|------|:------:|---------------|
| Home + categorias + destaques | ✅ | Conteúdo/CMS dinâmico limitado |
| Listagem `/produtos` | ✅ | Filtros avançados, Meilisearch UI |
| PDP `/produtos/[slug]` | ✅ | Reviews, variantes UX, SEO completo |
| Carrinho | ✅ | Link produto usa `product_id` vs `slug` |
| Checkout 3 passos | ✅ | Pagamento **FakeProvider** apenas |
| Pedido `/pedido/[id]` | ✅ | Tracking, timeline, notificações |
| Login / Cadastro | ✅ | Forgot password, verificação email |
| Minha conta | ⚠️ | UI **fora do design system** (tema claro) |
| Busca | ❌ | API `/public/search` sem página |
| Testes | ❌ | `test` script é noop |
| E2E | ❌ | Nenhum spec |
| LGPD / Cookies | ❌ | Banner consentimento |
| Multi-loja por domínio | ❌ | Slug fixo em env |
| Performance / Core Web Vitals | ⚠️ | Images, fontes, LCP |

### API (`apps/api`) — ~80% funcional, ~65% produção

| Área | Status | Gap principal |
|------|:------:|---------------|
| Admin CRUD completo | ✅ | Audit writes inconsistentes |
| Checkout + cart | ✅ | `store_id` em order/checkout |
| Pagamento cliente | ⚠️ | Fake apenas; Mercado Pago/Stripe Checkout loja |
| Notificações worker | ⚠️ | Email real + templates do admin |
| Meilisearch indexação | ⚠️ | Reindex automático em produto |
| Rate limit | ✅ Sprint 9 | — |
| Migração 005 billing | ✅ Sprint 9 | Rodar em staging/prod |

---

## 1. Estrutura da Sprint (4 fases lógicas)

```mermaid
flowchart LR
  subgraph phaseA [Fase A - Admin Producao]
    A1[Frontend APIs reais]
    A2[Billing UI Stripe]
    A3[Email + Convites]
    A4[UX + E2E + CI]
  end
  subgraph phaseB [Fase B - Storefront Core]
    B1[Design system unificado]
    B2[PDP + PLP premium]
    B3[Busca Meilisearch]
    B4[Checkout pagamento real]
  end
  subgraph phaseC [Fase C - Storefront Confiança]
    C1[Conta cliente premium]
    C2[Reviews + LGPD]
    C3[SEO + Performance]
    C4[E2E storefront]
  end
  subgraph phaseD [Fase D - Go-Live]
    D1[Multi-tenant dominio]
    D2[Observabilidade]
    D3[Staging smoke]
    D4[Producao]
  end
  phaseA --> phaseB
  phaseB --> phaseC
  phaseC --> phaseD
```

**Total estimado:** ~180–220 story points

---

# FASE A — Admin Panel Impecável (Produção)
**Duração:** 8–10 dias úteis · **Prioridade:** P0

---

## A1 — Conectar frontend às APIs reais (substituir mocks)

### A1.1 — Página Integrações (`/integracoes`)

**Estado:** API pronta em `apps/api/src/api/v1/admin/integrations.py`  
**Gap:** UI grava em `localStorage`

| ID | Tarefa | Arquivos | SP |
|----|--------|----------|:--:|
| A1.1.1 | Listar webhooks via `GET /admin/webhooks` com skeleton + empty | `integracoes/page.tsx` | 2 |
| A1.1.2 | Criar webhook modal: URL, eventos[], mostrar `secret` 1x | idem | 3 |
| A1.1.3 | Editar/desativar/deletar webhook | idem | 2 |
| A1.1.4 | Botão "Testar" → `POST /admin/webhooks/{id}/test` + toast resultado | idem | 2 |
| A1.1.5 | API Keys: listar, criar (mostrar key 1x), revogar | idem | 3 |

**Critérios de aceite:**
- [ ] Zero uso de `localStorage` em integracoes
- [ ] Secret/key exibidos uma única vez com aviso
- [ ] Erro de URL inválida tratado com toast

---

### A1.2 — Página Notificações (`/notificacoes`)

**Estado:** API em `notifications_admin.py`  
**Gap:** Templates em localStorage; bell pode estar ok

| ID | Tarefa | Arquivos | SP |
|----|--------|----------|:--:|
| A1.2.1 | Listar templates `GET /admin/notification-templates` | `notificacoes/page.tsx` | 2 |
| A1.2.2 | Editor por evento: subject, body, variáveis `{{order_number}}` | idem | 3 |
| A1.2.3 | Preview com dados mock | idem | 2 |
| A1.2.4 | Página lista notificações in-app (não só bell) com mark read | idem | 2 |
| A1.2.5 | Bell: `PATCH read-all`, badge unread da API | `NotificationBell.tsx` | 2 |

**Critérios de aceite:**
- [ ] Admin edita template → worker usa na próxima notificação
- [ ] Seed de templates default na primeira visita (backend)

---

### A1.3 — Matriz de Permissões (`/usuarios/permissoes`)

| ID | Tarefa | SP |
|----|--------|:--:|
| A1.3.1 | `GET /admin/roles` — listar roles + permissions[] | 3 |
| A1.3.2 | UI read-only v1 com tooltip "alterações via owner" | 2 |
| A1.3.3 | (Opcional v1.1) `PATCH /admin/roles/{role}` para owner | 5 |

---

## A2 — Billing Stripe (UI completa)

**Estado:** API `billing.py` + webhook Stripe  
**Gap:** Tab em Configurações não implementada

| ID | Tarefa | Detalhe técnico | SP |
|----|--------|-----------------|:--:|
| A2.1 | Tab "Plano & Billing" em `configuracoes/page.tsx` | Query `?tab=plano` | 3 |
| A2.2 | Card plano atual: nome, status, renewal date | `GET /admin/tenant` | 2 |
| A2.3 | Botão Upgrade → `POST /admin/billing/checkout` → redirect Stripe | 3 |
| A2.4 | Botão Portal → `GET /admin/billing/portal` | 2 |
| A2.5 | Tabela faturas + link PDF | `GET /admin/billing/invoices` | 3 |
| A2.6 | Banner global `past_due` no `AuthWrapper` | 2 |
| A2.7 | Tratar `402 LIMIT_REACHED` em mutations (toast + link upgrade) | `lib/api.ts` | 3 |

**Variáveis ambiente (API):**
```
STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=
STRIPE_PRICE_STARTER=
STRIPE_PRICE_PRO=
STRIPE_PRICE_PREMIUM=
ADMIN_APP_URL=
```

**Critérios de aceite:**
- [ ] Fluxo test mode: upgrade Pro → TenantBadge atualiza
- [ ] Webhook idempotente (log + replay manual documentado)
- [ ] Limite produtos bloqueia criação com CTA upgrade

---

## A3 — Auth, convites e email transacional

| ID | Tarefa | Backend | Frontend | SP |
|----|--------|---------|----------|:--:|
| A3.1 | Integrar Resend/SMTP (settings) | `domain/notifications/email.py` | — | 5 |
| A3.2 | Forgot password: enviar email com link | `auth.py` | `login/forgot` | 3 |
| A3.3 | Reset password: página já existe | — | `login/reset` | 1 |
| A3.4 | Convite: email com link + token Redis 7d | `users.py` | `usuarios` modal | 5 |
| A3.5 | Aceitar convite: `/login?invite=token` set password | novo endpoint | `login` | 5 |
| A3.6 | Revogar convite / reenviar | `users.py` | `usuarios` | 3 |

**Critérios de aceite:**
- [ ] Email chega em Mailpit (dev) e Resend (staging)
- [ ] Token expirado → mensagem clara
- [ ] Novo membro vê só stores do tenant

---

## A4 — Audit log, LGPD e dados

| ID | Tarefa | SP |
|----|--------|:--:|
| A4.1 | Middleware/helper `write_audit_log()` em todas mutations admin | 8 |
| A4.2 | ProductHistoryTab populado automaticamente | 2 |
| A4.3 | LGPD export PDF real (WeasyPrint ou HTML→PDF) | 5 |
| A4.4 | LGPD anonymize: audit + confirmação dupla | 3 |
| A4.5 | Relatórios: validar exports grandes (streaming CSV) | 3 |

---

## A5 — UX impecável (checklist 26 rotas)

**Padrão obrigatório por rota:** PageHeader · Skeleton · ErrorState+retry · AdminEmptyState · toast · ConfirmModal · dirty-state forms

| Rota | Skeleton | Error | Empty | Mobile | RBAC | SP total |
|------|:--------:|:-----:|:-----:|:------:|:----:|:--------:|
| `/` | ☐ | ☐ | ☐ | ☐ | ☐ | 2 |
| `/produtos` | ☐ | ☐ | ☐ | ☐ | ☐ | 2 |
| `/produtos/novo` | ☐ | ☐ | — | ☐ | ☐ | 2 |
| `/produtos/[id]` | ☐ | ☐ | — | ☐ | ☐ | 2 |
| `/categorias` | ☐ | ☐ | ☐ | ☐ | ☐ | 2 |
| `/marcas` | ☐ | ☐ | ☐ | ☐ | ☐ | 2 |
| `/estoque` | ☐ | ☐ | ☐ | ☐ | ☐ | 3 |
| `/pedidos` | ☐ | ☐ | ☐ | ☐ | ☐ | 4 |
| `/pedidos/print` | ☐ | ☐ | — | ☐ | ☐ | 1 |
| `/promocoes` | ☐ | ☐ | ☐ | ☐ | ☐ | 2 |
| `/cupons` + `/novo` | ☐ | ☐ | ☐ | ☐ | ☐ | 2 |
| `/clientes` + `[id]` | ☐ | ☐ | ☐ | ☐ | ☐ | 3 |
| `/reviews` | ☐ | ☐ | ☐ | ☐ | ☐ | 2 |
| `/relatorios` | ☐ | ☐ | ☐ | ☐ | ☐ | 2 |
| `/integracoes` | ☐ | ☐ | ☐ | ☐ | ☐ | 2 |
| `/notificacoes` | ☐ | ☐ | ☐ | ☐ | ☐ | 2 |
| `/configuracoes` | ☐ | ☐ | — | ☐ | ☐ | 3 |
| `/auditoria` | ☐ | ☐ | ☐ | ☐ | ☐ | 2 |
| `/usuarios` + permissoes | ☐ | ☐ | ☐ | ☐ | ☐ | 3 |

**Tarefas transversais:**

| ID | Tarefa | SP |
|----|--------|:--:|
| A5.1 | Mobile: tabelas → card layout (pedidos, produtos, clientes) | 8 |
| A5.2 | Modais: focus trap, Escape, aria-modal | 5 |
| A5.3 | Lighthouse admin ≥90 a11y, ≥85 perf | 5 |
| A5.4 | Bundle analyzer: dynamic import Recharts | 3 |

---

## A6 — Qualidade Admin

| ID | Tarefa | SP |
|----|--------|:--:|
| A6.1 | E2E: `07-store-switch`, `08-billing`, `09-invite`, `10-mobile-nav` | 8 |
| A6.2 | E2E: RBAC viewer bloqueado em 5 rotas | 3 |
| A6.3 | Vitest: testes páginas críticas (login, produtos list) | 5 |
| A6.4 | CI: `admin-saas-ci.yml` + E2E job + artifacts | 5 |
| A6.5 | Sentry Next.js admin + source maps | 3 |
| A6.6 | Atualizar `CHANGELOG.md` v1.0.0 | 1 |

**Fase A total:** ~115 SP

---

# FASE B — Storefront Core Commerce (Excelente)
**Duração:** 8–10 dias úteis · **Prioridade:** P0

---

## B1 — Design system e fundação

**Problema:** `minha-conta` usa tema claro genérico; resto é dark premium.

| ID | Tarefa | Arquivos | SP |
|----|--------|----------|:--:|
| B1.1 | Auditoria tokens: cores, tipografia, spacing em `globals.css` | `globals.css`, `tailwind.config` | 3 |
| B1.2 | Refatorar `minha-conta` para tema premium | `minha-conta/page.tsx` | 5 |
| B1.3 | Refatorar `login` + `cadastro` consistência | ambos | 3 |
| B1.4 | Header: carrinho badge, auth menu, busca | `Header.tsx` | 5 |
| B1.5 | Footer: links legais, redes, settings da loja | `Footer.tsx` | 3 |
| B1.6 | Settings dinâmicos: logo, WhatsApp, nome loja via API | `GET /public/settings` novo | 5 |

**API necessária:**
- `GET /api/v1/public/store` → `{ name, logo, phone, whatsapp, address, policies }`

---

## B2 — PLP (listagem) e PDP (produto)

### B2.1 — Listagem `/produtos`

| ID | Tarefa | SP |
|----|--------|:--:|
| B2.1.1 | Filtros: categoria, marca, preço min/max, ordenação | 5 |
| B2.1.2 | Paginação URL-sync `?page=&sort=` | 3 |
| B2.1.3 | Grid responsivo 2/3/4 colunas | 2 |
| B2.1.4 | Breadcrumbs + SEO meta | 2 |
| B2.1.5 | Empty state ilustrado | 1 |

### B2.2 — PDP `/produtos/[slug]`

| ID | Tarefa | SP |
|----|--------|:--:|
| B2.2.1 | Seletor variantes: cor, storage, condição — preço dinâmico | 8 |
| B2.2.2 | Galeria imagens: zoom, thumbnails, swipe mobile | 5 |
| B2.2.3 | Estoque em tempo real: "X disponíveis" / esgotado | 3 |
| B2.2.4 | Add to cart com validação variant obrigatória | 3 |
| B2.2.5 | JsonLd Product completo (offer, availability) | 2 |
| B2.2.6 | Fix link carrinho: usar `slug` não `product_id` | 1 |

### B2.3 — Home premium

| ID | Tarefa | SP |
|----|--------|:--:|
| B2.3.1 | Hero configurável via settings (banner, CTA) | 5 |
| B2.3.2 | Seções: promo banner, trust badges, Instagram | 5 |
| B2.3.3 | ISR/revalidate alinhado com invalidação admin | 3 |

---

## B3 — Busca Meilisearch

**Estado:** API `public/search.py` existe

| ID | Tarefa | SP |
|----|--------|:--:|
| B3.1 | Página `/busca?q=` com resultados | 5 |
| B3.2 | Autocomplete no Header (debounce 300ms) | 5 |
| B3.3 | Highlight termos nos resultados | 3 |
| B3.4 | Backend: reindex hook em product create/update/delete | 5 |
| B3.5 | Fallback para DB search se Meili down | 3 |

---

## B4 — Checkout e pagamento real (cliente)

**Estado:** `FakePaymentProvider` — produção exige provedor real

| ID | Tarefa | Detalhe | SP |
|----|--------|---------|:--:|
| B4.1 | Abstração `PaymentProvider` port | já existe parcial | 2 |
| B4.2 | **Mercado Pago** ou **Stripe Checkout** (PIX + cartão) | adapter novo | 13 |
| B4.3 | Webhook pagamento loja → confirmar order `paid` | `webhooks/payment.py` | 8 |
| B4.4 | Página obrigado: QR PIX + polling status | checkout done step | 5 |
| B4.5 | Cálculo frete: CEP → API Correios ou tabela fixa admin | settings + checkout | 8 |
| B4.6 | Cupom: mensagens erro claras | carrinho | 2 |
| B4.7 | Idempotency-Key no complete checkout | header | 2 |
| B4.8 | Guest checkout vs logado: merge cart opcional | 5 |

**Critérios de aceite:**
- [ ] PIX real gera QR válido em sandbox
- [ ] Webhook confirma → status `paid` → email cliente
- [ ] Estoque reservado/liberado corretamente em falha pagamento

**Fase B total:** ~110 SP

---

# FASE C — Storefront Confiança, SEO e Qualidade
**Duração:** 6–8 dias úteis · **Prioridade:** P1

---

## C1 — Conta do cliente premium

| ID | Tarefa | SP |
|----|--------|:--:|
| C1.1 | Minha conta: tabs Pedidos, Perfil, Endereços | 8 |
| C1.2 | Detalhe pedido: timeline status, PIX pendente, tracking | 5 |
| C1.3 | Editar perfil + trocar senha | 5 |
| C1.4 | Address book CRUD (API nova) | 8 |
| C1.5 | Link pedido guest por email + token mágico | 8 |

**API nova:**
- `GET/PATCH /customer/profile`
- `GET/POST/PATCH/DELETE /customer/addresses`
- `GET /customer/orders/{id}` com timeline

---

## C2 — Reviews e social proof

| ID | Tarefa | SP |
|----|--------|:--:|
| C2.1 | PDP: listar reviews aprovadas + média estrelas | 5 |
| C2.2 | Form enviar review (logado, pós-compra) | 5 |
| C2.3 | Moderação já no admin — validar fluxo E2E | 2 |

---

## C3 — LGPD, legal e SEO

| ID | Tarefa | SP |
|----|--------|:--:|
| C3.1 | Cookie banner + preferências (essential/analytics) | 5 |
| C3.2 | Páginas: `/privacidade`, `/termos`, `/trocas` (MD ou CMS) | 3 |
| C3.3 | `sitemap.xml` dinâmico (produtos, categorias) | 5 |
| C3.4 | `robots.txt` + meta robots | 1 |
| C3.5 | Open Graph + Twitter cards todas páginas | 3 |
| C3.6 | Canonical URLs | 2 |

---

## C4 — Performance e a11y

| ID | Tarefa | SP |
|----|--------|:--:|
| C4.1 | `next/image` em todas imagens produto | 5 |
| C4.2 | Font subsetting (Inter/local) | 2 |
| C4.3 | Lighthouse storefront: LCP <2.5s, CLS <0.1 | 5 |
| C4.4 | a11y: focus, labels, contraste AA | 5 |
| C4.5 | `prefers-reduced-motion` | 2 |

---

## C5 — Testes Storefront

| ID | Tarefa | SP |
|----|--------|:--:|
| C5.1 | Vitest: format, cart store, schemas | 5 |
| C5.2 | Playwright: browse → cart → checkout (sandbox) | 8 |
| C5.3 | Playwright: login → minha conta → pedido | 5 |
| C5.4 | CI job `storefront-ci.yml` | 3 |

**Fase C total:** ~95 SP

---

# FASE D — Plataforma SaaS e Go-Live
**Duração:** 5–7 dias úteis · **Prioridade:** P0 para SaaS, P1 para single-tenant

---

## D1 — Multi-tenant por domínio (SaaS real)

| ID | Tarefa | SP |
|----|--------|:--:|
| D1.1 | Resolver store por `Host` header (middleware API) | 8 |
| D1.2 | Storefront middleware: slug da loja por domínio | 5 |
| D1.3 | Admin: campo domínio custom em configurações | 5 |
| D1.4 | SSL wildcard + doc Caddy | 3 |
| D1.5 | Onboarding tenant: criar tenant + store + owner (script/CLI) | 5 |

---

## D2 — Observabilidade e ops

| ID | Tarefa | SP |
|----|--------|:--:|
| D2.1 | Sentry API (FastAPI) | 3 |
| D2.2 | OpenTelemetry traces end-to-end | 5 |
| D2.3 | Health checks: `/ready` composto em compose | 2 |
| D2.4 | Logs estruturados JSON em produção | 3 |
| D2.5 | Alertas: error rate, payment failures (Grafana) | 5 |
| D2.6 | Backup PostgreSQL automatizado | 3 |

---

## D3 — Staging e deploy

| ID | Tarefa | SP |
|----|--------|:--:|
| D3.1 | Ambiente staging (Vercel + Railway/Fly ou compose) | 5 |
| D3.2 | Runbook deploy atualizado | 2 |
| D3.3 | Smoke test script 30 min (checklist automatizado parcial) | 5 |
| D3.4 | Seed staging: 2 tenants, planos, produtos demo | 3 |
| D3.5 | Documentação `.env.example` completo root + apps | 2 |

---

## D4 — Segurança produção

| ID | Tarefa | SP |
|----|--------|:--:|
| D4.1 | Pentest checklist OWASP API + Next | 5 |
| D4.2 | CORS restrito por ambiente | 2 |
| D4.3 | Secrets: nunca em client; rotate policy | 2 |
| D4.4 | RLS PostgreSQL (opcional v1.1) ou audit tenant isolation | 8 |
| D4.5 | Rate limit por IP + por tenant | 3 |

**Fase D total:** ~75 SP

---

# 2. Backlog API consolidado (novos endpoints)

| Endpoint | Fase | Descrição |
|----------|------|-----------|
| `GET /public/store` | B1 | Settings públicos da loja |
| `GET /public/search` | B3 | Já existe — integrar UI |
| `GET /admin/roles` | A1 | Matriz RBAC |
| `POST /auth/accept-invite` | A3 | Aceitar convite |
| `GET/PATCH /customer/profile` | C1 | Perfil cliente |
| CRUD `/customer/addresses` | C1 | Endereços |
| `GET /customer/orders/{id}/timeline` | C1 | Timeline pedido |
| Webhook MP/Stripe payment | B4 | Confirmar pagamento |
| Middleware tenant por Host | D1 | SaaS |

---

# 3. Matriz de dependências críticas

| Bloqueador | Bloqueia |
|------------|----------|
| Migração 005 em staging | Billing, integrações, notificações |
| Email transacional (A3) | Convites, forgot password produção |
| Payment provider real (B4) | Go-live vendas reais |
| Audit writes (A4) | Histórico produto confiável |
| Meilisearch reindex (B3) | Busca útil |
| Domínio multi-tenant (D1) | SaaS venda para múltiplos clientes |

---

# 4. Definition of Done (v1.0.0)

Uma história só é **DONE** quando:

### Código
- [ ] Typecheck + lint PASS (admin + storefront + API)
- [ ] Sem `console.log` / secrets no diff
- [ ] Migrações revisadas com downgrade

### Testes
- [ ] Unitários novos: happy + 2 negativos
- [ ] E2E do fluxo crítico passa em CI
- [ ] Admin: ≥275 tests; Storefront: ≥50 tests mínimo

### Segurança
- [ ] RBAC/tenant validado no endpoint
- [ ] Inputs validados (Zod/Pydantic)

### UX
- [ ] Loading, erro, vazio onde aplicável
- [ ] Mobile 360px sem scroll horizontal quebrado
- [ ] Lighthouse: admin a11y ≥90; storefront perf ≥85

### Ops
- [ ] CHANGELOG atualizado
- [ ] Runbook passo revisado
- [ ] Staging smoke PASS

---

# 5. Cronograma sugerido (semana a semana)

| Semana | Foco | Entregável |
|--------|------|------------|
| 1 | A1 + A2 | Integrações, Notificações, Billing UI |
| 2 | A3 + A4 + A5 (rotas críticas) | Email, audit, UX pedidos/produtos |
| 3 | A5 + A6 | Mobile, E2E admin, CI completo |
| 4 | B1 + B2 | Design unificado, PDP/PLP premium |
| 5 | B3 + B4 | Busca, pagamento real |
| 6 | C1 + C2 + C3 | Conta cliente, reviews, SEO/LGPD |
| 7 | C4 + C5 + D1 | Performance, testes SF, multi-tenant |
| 8 | D2 + D3 + D4 | Observabilidade, staging, go-live |

---

# 6. Riscos e mitigação

| Risco | Prob. | Impacto | Mitigação |
|-------|:-----:|:-------:|-----------|
| Integração pagamento atrasa | Média | Alto | Manter Fake em staging; MP sandbox paralelo |
| Email deliverability | Média | Médio | Resend + domínio verificado cedo |
| Meilisearch drift index | Alta | Médio | Reindex job + health check |
| Scope creep storefront | Alta | Alto | Fase C só após B4 checkout real |
| Multi-tenant complexidade | Média | Alto | D1 opcional para single-tenant launch |

---

# 7. Fora de escopo v1.0.0 (v1.1+)

- App mobile nativo
- Marketplace multi-vendor
- ERP (Bling, Tiny) integração
- i18n EN/ES
- Dark/light toggle admin
- Storybook design system
- PWA offline
- Assistente IA no admin
- Programa de fidelidade / cashback

---

# 8. Métricas de sucesso (go-live)

| Métrica | Target |
|---------|--------|
| Uptime API | ≥99.5% |
| Checkout conversion (sandbox→prod) | Baseline medido |
| Lighthouse storefront mobile | Perf ≥85, A11y ≥90 |
| Admin E2E CI | 10+ specs green |
| Tempo deploy | <30 min com runbook |
| Zero P0 segurança abertos | Sim |

---

> **Documento:** Sprint 10 — Produção Completa  
> **Arquivo:** `docs/sprint/10-sprint-producao-completa.md`  
> **Próximo passo:** Priorizar Fase A (admin) em paralelo com B1–B2 (storefront design) se 2 devs; caso contrário sequencial A→B→C→D.
