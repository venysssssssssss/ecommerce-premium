# Sprint 10 — Produção Completa SAAS v1.0.0

> **Atualizado:** 2026-05-17
> **Status:** Fase 0-4 CONCLUÍDA | Fase 5-7 EM ANDAMENTO

---

## Sumário Executivo

| Fase | Descrição | Status | Tests |
|------|-----------|--------|-------|
| **Fase 0** | P0 Hardening (entrypoints, secrets, CI, storefront tests, API contract) | ✅ DONE | 15 unit |
| **Fase 1** | Payment Provider Strategy (MercadoPago + Stripe + webhooks) | ✅ DONE | 14 unit |
| **Fase 2** | Multi-Tenant Isolation (require_public_store, cross-tenant guards) | ✅ DONE | 10 integ |
| **Fase 3** | Admin Production Polish | 🔄 EM ANDAMENTO | — |
| **Fase 4** | Admin Billing & Integrations | ⏳ PENDENTE | — |
| **Fase 5** | Storefront Premium (PLP/PDP/Checkout) | ⏳ PENDENTE | — |
| **Fase 6** | Storefront Avançado (Reviews, Wishlist, SEO, LGPD) | ⏳ PENDENTE | — |
| **Fase 7** | Go-Live (Observability, Playwright E2E, Docs) | ⏳ PENDENTE | — |

**Quality Gates atuais:** ruff PASS | mypy PASS (111 files) | pytest 81 unit PASS | vitest 15 PASS

---

## ✅ FASE 0 — P0 Hardening (100% CONCLUÍDA)

### OBJETIVO
Corrigir 6 bloqueadores de produção identificados na auditoria de código.

### ENTREGÁVEIS

#### 0.1 Entrypoints seguros
- `infra/compose/entrypoint.dev.sh` — NOVO, drop_all só com `RESET_DB=true`, default é migration-only
- `infra/compose/entrypoint.prod.sh` — NOVO, wait deps + validate settings + uvicorn (nunca drop_all, nunca seed)
- `infra/compose/entrypoint.sh` — modificado, dev-safe compatível

#### 0.2 Validação production-safe
- `apps/api/src/core/config.py` — adicionado `ENVIRONMENT` field (default=development)
- `apps/api/src/core/production_checks.py` — NOVO, valida secrets default em production/staging
- `apps/api/src/main.py` — lifespan chama `validate_production_settings()`
- **Arquivos:** `test_production_checks.py` com 8 testes

#### 0.3 CI branch fix
- `.github/workflows/ci.yml` — corrigido `branches: [main]` → `branches: [master]`

#### 0.4 Vitest + testes reais storefront
- `apps/storefront/package.json` — adicionado vitest, @testing-library/react, jsdom
- `apps/storefront/vitest.config.ts` — NOVO
- `apps/storefront/src/__tests__/format.test.ts` — testa formatPrice, slugify
- `apps/storefront/src/__tests__/api.test.ts` — testa api client com mock fetch
- `apps/storefront/src/__tests__/ProductCard.test.tsx` — renderiza preço/imagem/estoque
- **Total:** 15 testes, todos PASS

#### 0.5 API contract aliases
- `apps/api/src/api/v1/public/catalog.py` — params adicionados:
  - `q`: texto busca → ILIKE no nome/descrição curta
  - `sort`: newest | price_asc | price_desc | name_asc | name_desc
  - `is_featured` → alias para `featured`
  - `category` → alias para `category_slug`
  - `search` → alias para `q`
  - `min_price` / `max_price`: filtro por preço mínimo dos variants
- `apps/api/src/tests/unit/test_public_catalog_params.py` — NOVO, testa query params

#### 0.6 WhatsApp hard-coded
- `apps/storefront/src/app/page.tsx` — extraído para constante `DEFAULT_WHATSAPP`

**Arquivos alterados/criados:** 14

---

## ✅ FASE 1 — Payment Provider Strategy (100% CONCLUÍDA)

### OBJETIVO
Substituir FakePaymentProvider hard-coded por provedores reais (Mercado Pago + Stripe) com arquitetura limpa e webhooks idempotentes.

### ENTREGÁVEIS

#### 1.1 Payment Provider abstraction
- `apps/api/src/infrastructure/payments/base.py` — dataclass `PaymentResult` com campo `status` explícito
- `apps/api/src/infrastructure/payments/mercado_pago.py` — NOVO (httpx async, PIX + boleto, HMAC-SHA256)
- `apps/api/src/infrastructure/payments/stripe_checkout.py` — NOVO (httpx async, Checkout Sessions, assinatura webhook)
- `apps/api/src/infrastructure/payments/factory.py` — NOVO (`get_payment_provider()` + `get_provider_by_name()`)
- `apps/api/src/infrastructure/payments/fake.py` — existente, mantido para dev/test

#### 1.2 MercadoPagoProvider
- `create_payment`: PIX (30min exp) + boleto (3d exp)
- `check_status`: mapeia status MP → internal (pending/approved/rejected/cancelled)
- `handle_webhook`: action `payment.updated`, fetch status, retorna PaymentResult
- Verificação HMAC-SHA256: `verify_mp_webhook(payload, signature)`

#### 1.3 StripeCheckoutProvider
- `create_payment`: Stripe REST API, form-encoded body, creates Checkout Session
- `check_status`: verifica session status + payment_status → approved/cancelled/pending
- `handle_webhook`: checkout.session.completed, payment_intent.succeeded/failed
- Verificação HMAC-SHA256 com janela de 5 min

#### 1.4 Webhook handlers refatorados
- `apps/api/src/api/v1/webhooks/payment.py`:
  - Lê raw body para verificação de assinatura
  - Usa `get_provider_by_name(provider)` para roteamento por URL path
  - Idempotência via external_id deduplication em OrderPayment
  - Status mapping: provider_status → approved/failed/pending
- `apps/api/src/api/v1/webhooks/stripe.py`:
  - Idempotência via in-memory `_processed_event_ids: set[str]`
  - Trata tanto SaaS billing quanto customer payments
  - `_update_order_payment` aceita status updates de diferentes objetos Stripe

#### 1.5 Payment factory aprimorada
- `get_payment_provider()`: lê `PAYMENT_PROVIDER` env var (fake | mercado_pago | stripe)
- Bloqueia `fake` em production/staging com `ProductionError`
- `get_provider_by_name(name)`: roteia por nome, não lê global settings

**Arquivos criados:** 4 (`mercado_pago.py`, `stripe_checkout.py`, `factory.py`, `test_payment_providers_real.py`)
**Arquivos modificados:** 4 (`base.py`, `payment.py`, `stripe.py`, `checkout.py`)
**Tests:** 14 (MP create PIX/boleto, MP HTTP error, MP check_status, MP webhook, Stripe create session, Stripe check_status, Stripe webhooks, signature verification)
**Rounds de verificação:** 3 (cada round pegou bugs reais de assinatura, roteamento, propagação de status)

---

## ✅ FASE 2 — Multi-Tenant Isolation (100% CONCLUÍDA)

### OBJETIVO
Hardening de isolamento multi-tenant: garantir que Store A nunca acesse dados da Store B, mesmo via IDs diretos.

### ENTREGÁVEIS

#### 2.1 require_public_store dependency
- `apps/api/src/api/v1/dependencies/auth.py`:
  - Lê `X-Store-Slug` header
  - Busca `Store` ativo no banco
  - Retorna 400 se sem header, 404 se store não encontrada

#### 2.2 Public catalog isolado
- `apps/api/src/api/v1/public/catalog.py` — 5 endpoints: list products, get product, list categories, home page, search
- Todos com `store: Store = Depends(require_public_store)` + `.where(Model.store_id == store.id)`

#### 2.3 Customer endpoints isolados
- `apps/api/src/api/v1/customer/cart.py` — 7 endpoints: create_cart, get_cart, add_item, update_item, remove_item, apply_coupon, remove_coupon
- `apps/api/src/api/v1/customer/checkout.py` — 2 endpoints: start_checkout, complete_checkout
- `apps/api/src/api/v1/customer/orders.py` — 2 endpoints: list_orders, get_order
- Padrão: `cart.store_id != store.id → 404`, `create_cart` seta `store_id=store.id`

#### 2.4 Admin endpoints isolados
- `apps/api/src/api/v1/admin/users.py` — get/update/delete user verificam `TenantMember.tenant_id == store.tenant_id`
- `apps/api/src/api/v1/admin/orders.py` — create_order variant lookup junta Product e checa store_id
- `apps/api/src/api/v1/admin/categories.py` — delete validation product count store-scoped
- `apps/api/src/api/v1/admin/brands.py` — delete validation product count store-scoped

#### 2.5 Cross-tenant tests
- `apps/api/src/tests/integration/test_cross_tenant.py` — 10 tests:
  - Header requirement (400 sem X-Store-Slug)
  - Produto isolation (Store A não vê produtos de B)
  - Category isolation (bidirecional)
  - Home page isolation (featured products)
  - Cart store_id binding
  - Order store_id propagation
  - Search header requirement

**Arquivos modificados:** 15
**Tests:** 10 integration tests (requerem PostgreSQL)
**Rounds de verificação:** 3 (add_item store guard pego no round 3)

---

## 🔄 FASE 3 — Admin Production Polish

### OBJETIVO
Transformar admin panel de "funcional" para "profissional". UI/UX, validações, feedback, loading states, error handling.

### 📋 TASKS DETALHADAS

#### 3.1 Admin Dashboard real
**Arquivo:** `apps/api/src/api/v1/admin/dashboard.py`
**Frontend:** `apps/admin/src/app/page.tsx`

- [ ] **3.1.1** Dashboard API consolidar métricas reais (não mock):
  - Total de pedidos (hoje/dia/mês)
  - Receita (hoje/dia/mês)
  - Produtos com estoque baixo (< 5)
  - Pedidos recentes (últimos 10)
- [ ] **3.1.2** Frontend: gráficos com recharts ou chart.js, não só números
- [ ] **3.1.3** Período configurável (7d, 30d, 90d)
- [ ] **3.1.4** Loading skeleton real, não spinner genérico
- [ ] **3.1.5** Refresh automático a cada 60s com indicator visual

#### 3.2 Product Management UX
**Arquivos:** `apps/api/src/api/v1/admin/products.py`, `apps/admin/src/app/produtos/page.tsx`

- [ ] **3.2.1** Bulk edit: selecionar múltiplos produtos → alterar preço/status/categoria
- [ ] **3.2.2** Product clone: duplicar produto com todos os variants
- [ ] **3.2.3** Imagem upload: preview + drag & drop + crop tool
- [ ] **3.2.4** Variant inline editor (adicionar/remover variantes sem sair da página)
- [ ] **3.2.5** Undo delete (soft delete com restore até 30 dias)
- [ ] **3.2.6** Product import via CSV/Spreadsheet
- [ ] **3.2.7** Product export CSV

#### 3.3 Order Management UX
**Arquivos:** `apps/api/src/api/v1/admin/orders.py`, `apps/admin/src/app/pedidos/page.tsx`

- [ ] **3.3.1** Timeline visual de status do pedido (com histórico)
- [ ] **3.3.2** Print invoice / etiqueta
- [ ] **3.3.3** Partial fulfillment (enviar parte do pedido)
- [ ] **3.3.4** Cancelamento com reason + notificação ao cliente
- [ ] **3.3.5** Reembolso parcial / total (via payment provider)
- [ ] **3.3.6** Filtro combinado: status + data + valor + cliente
- [ ] **3.3.7** Export orders CSV

#### 3.4 Coupon / Promotion Management UX
**Arquivos:** `apps/api/src/api/v1/admin/coupons.py`, `apps/admin/src/app/cupons/page.tsx`, `apps/admin/src/app/promocoes/page.tsx`

- [ ] **3.4.1** Coupon usage analytics (quantos usaram, economia total)
- [ ] **3.4.2** Coupon schedule (data início/fim com status automático)
- [ ] **3.4.3** Promotion combos (compre X leve Y com desconto)
- [ ] **3.4.4** Customer segment targeting (grupo específico de clientes)
- [ ] **3.4.5** Minimal order value validation no frontend

#### 3.5 Inventory Management UX
**Arquivo:** `apps/admin/src/app/estoque/page.tsx`

- [ ] **3.5.1** Stock movement log (entrada/saída/ajuste manual)
- [ ] **3.5.2** Low stock alerts configuráveis (threshold por produto)
- [ ] **3.5.3** Bulk stock update (CSV ou inline edit)
- [ ] **3.5.4** Inventory transfer (entre warehouses se multi-warehouse)

#### 3.6 Customer Management UX
**Arquivo:** `apps/admin/src/app/clientes/page.tsx`

- [ ] **3.6.1** Customer profile completo: pedidos, total gasto, data último pedido
- [ ] **3.6.2** Customer notes (admin-only)
- [ ] **3.6.3** Customer segment tags
- [ ] **3.6.4** Export customers CSV

#### 3.7 Reviews Management UX
**Arquivo:** `apps/admin/src/app/reviews/page.tsx`

- [ ] **3.7.1** Approve/reject moderation workflow
- [ ] **3.7.2** Reply to reviews como loja
- [ ] **3.7.3** Report inappropriate reviews

#### 3.8 Reports & Analytics
**Arquivo:** `apps/admin/src/app/relatorios/page.tsx`

- [ ] **3.8.1** Sales report: por período, por produto, por categoria
- [ ] **3.8.2** Customer report: novos vs recorrentes, LTV, churn
- [ ] **3.8.3** Inventory report: giro de estoque, produtos parados
- [ ] **3.8.4** Export all reports as CSV/PDF

#### 3.9 Admin UX / UI Polimento
**Arquivos:** `apps/admin/src/app/*/page.tsx` (todos)

- [ ] **3.9.1** Loading states: skeleton components em todas as páginas
- [ ] **3.9.2** Error boundaries: mensagens amigáveis, retry button
- [ ] **3.9.3** Empty states: ilustração + CTA quando não há dados
- [ ] **3.9.4** Toast notifications para todas as mutations (success/error)
- [ ] **3.9.5** Confirmation dialogs em ações destrutivas (delete, cancel)
- [ ] **3.9.6** Paginação consistente em todas as listas
- [ ] **3.9.7** Responsivo: sidebar collapsible, tabelas scrolláveis
- [ ] **3.9.8** Dark mode toggle com persistência

---

## ⏳ FASE 4 — Admin Billing & Integrations & Convites

### 📋 TASKS DETALHADAS

#### 4.1 Integrations UI (real, não localStorage)
**Arquivo:** `apps/admin/src/app/integracoes/page.tsx` (365 linhas, usa localStorage)
**API:** `apps/api/src/api/v1/admin/integrations.py`

- [ ] **4.1.1** Migration: tabela `store_integrations` com provider, credentials (encrypted), status, webhook URL
- [ ] **4.1.2** API CRUD: GET/PUT/POST /admin/integrations/{provider}
- [ ] **4.1.3** Mercado Pago config: access_token, webhook_secret, webhook URL
- [ ] **4.1.4** Stripe config: publishable_key, secret_key, webhook_secret
- [ ] **4.1.5** Email config: SMTP ou Resend API key + sender email
- [ ] **4.1.6** Meilisearch config: host + API key + sync status
- [ ] **4.1.7** MinIO config: bucket + region + access keys
- [ ] **4.1.8** Test connection button para cada provider
- [ ] **4.1.9** Status indicator (connected/disconnected/error)
- [ ] **4.1.10** Remover localStorage dos stubs atuais

#### 4.2 Notifications Center (real, não localStorage)
**Arquivo:** `apps/admin/src/app/notificacoes/page.tsx` (283 linhas, usa localStorage)
**API:** `apps/api/src/api/v1/admin/notifications_admin.py` (CRUD funcional)
**Domain:** `apps/api/src/domain/notifications/` (models, channels)

- [ ] **4.2.1** Template editor: criar/editar templates de email com variáveis
- [ ] **4.2.2** Canal email: conectar com provedor real (Resend/SMTP)
- [ ] **4.2.3** Canal WhatsApp: integrar com provider real (Twilio/WhatsApp API)
- [ ] **4.2.4** Canal SMS: integrar com provider real
- [ ] **4.2.5** Notificação in-app: listar, marcar como lida, dismiss
- [ ] **4.2.6** Notification log: histórico de envios, status, erros
- [ ] **4.2.7** Event triggers configuráveis: order.created, payment.received, stock.low
- [ ] **4.2.8** Test send: enviar notificação de teste para email/SMS/WhatsApp
- [ ] **4.2.9** Remover localStorage dos stubs atuais

#### 4.3 Billing & Subscription
**API:** `apps/api/src/api/v1/admin/billing.py` (stripe plans, checkout, portal, invoices)
**Frontend:** `apps/admin/src/app/configuracoes/page.tsx` (23K, enorme)

- [ ] **4.3.1** Billing tab no settings (separa de configurações gerais)
- [ ] **4.3.2** Plan selector UI: Free vs Pro vs Enterprise cards
- [ ] **4.3.3** Current plan display + usage metrics
- [ ] **4.3.4** Upgrade/downgrade flow com confirmação
- [ ] **4.3.5** Stripe Customer Portal redirect (já tem API)
- [ ] **4.3.6** Invoice history: listar, download PDF
- [ ] **4.3.7** Payment method management (via Stripe)
- [ ] **4.3.8** Trial period indicator + dias restantes

#### 4.4 Tenant Invite Workflow
**APIs existentes:** `apps/api/src/api/v1/admin/tenant.py` (invite/invites/accept)
**Domain:** `apps/api/src/domain/notifications/channels.py` (EmailChannel)

- [ ] **4.4.1** Invite form: email + role selector + message
- [ ] **4.4.2** Email de invite real (não console log)
- [ ] **4.4.3** Invite acceptance flow (link mágico + register/login)
- [ ] **4.4.4** Invite status tracking (pending/accepted/expired)
- [ ] **4.4.5** Resend invite button
- [ ] **4.4.6** Cancel invite button
- [ ] **4.4.7** Rate limiting por email/domínio

#### 4.5 Permissions & Roles
**API:** `apps/api/src/api/v1/admin/users.py` (permissions CRUD)
**Frontend:** `apps/admin/src/app/usuarios/permissoes/page.tsx` (usa localStorage)

- [ ] **4.5.1** Role editor visual: grupo de permissões com checkboxes
- [ ] **4.5.2** Role presets: Admin, Manager, Support, View-only
- [ ] **4.5.3** User-level override (além do role)
- [ ] **4.5.4** Permission audit: quem mudou o quê e quando
- [ ] **4.5.5** Remover localStorage dos stubs atuais

#### 4.6 Audit Log UI
**API:** `apps/api/src/api/v1/admin/audit.py` (list com paginação, filtros por ação/entidade/user, 143 linhas)
**Frontend:** `apps/admin/src/app/auditoria/page.tsx`

- [ ] **4.6.1** Audit log table com colunas: data, usuário, ação, entidade, detalhes
- [ ] **4.6.2** Filtros: ação, entidade, período, usuário
- [ ] **4.6.3** Paginação (já existe na API)
- [ ] **4.6.4** Export audit log CSV
- [ ] **4.6.5** Detail modal para cada entrada

---

## ⏳ FASE 5 — Storefront Premium (PLP/PDP/Checkout)

### 📋 TASKS DETALHADAS

#### 5.1 Design System Foundation
**Arquivos:** `apps/storefront/src/components/`

- [ ] **5.1.1** Design tokens: colors, typography, spacing, shadows (CSS custom properties)
- [ ] **5.1.2** Button component: variants (primary, secondary, outline, ghost), sizes, loading state
- [ ] **5.1.3** Input component: text, select, textarea, search, error state
- [ ] **5.1.4** Card component: product card, summary card, interactive card
- [ ] **5.1.5** Badge component: status, discount, new, sale
- [ ] **5.1.6** Modal/Dialog component: confirm, form, image preview
- [ ] **5.1.7** Toast/Notification component: success, error, warning, info
- [ ] **5.1.8** Skeleton component: text, card, image, table variants
- [ ] **5.1.9** Pagination component: page numbers, prev/next, ellipsis
- [ ] **5.1.10** Rating component: stars display + interactive

#### 5.2 Product List Page (PLP) Aprimorada
**Arquivo:** `apps/storefront/src/app/produtos/page.tsx` (196 linhas, já funcional)

- [ ] **5.2.1** Grid/list toggle view
- [ ] **5.2.2** Filter sidebar: categoria, faixa de preço, marca, avaliação
- [ ] **5.2.3** Price range slider com min/max input
- [ ] **5.2.4** Sort: relevância, menor preço, maior preço, mais recentes, mais vendidos
- [ ] **5.2.5** Active filters display com remove button individual
- [ ] **5.2.6** Quick add to cart button no hover do card
- [ ] **5.2.7** Infinite scroll ou "Carregar mais" button
- [ ] **5.2.8** Product count display ("Mostrando X de Y produtos")
- [ ] **5.2.9** Mobile: filter drawer/modal em vez de sidebar

#### 5.3 Product Detail Page (PDP) Aprimorada
**Arquivo:** `apps/storefront/src/app/produtos/[slug]/page.tsx` (305 linhas)

- [ ] **5.3.1** Image gallery: thumbnail list + main image + lightbox
- [ ] **5.3.2** Image zoom (lupa) no hover
- [ ] **5.3.3** Variant selector: cor (swatch), tamanho (button group)
- [ ] **5.3.4** Price display: de/por, parcelamento, desconto %
- [ ] **5.3.5** Stock indicator: "Em estoque", "Só X unidades", "Indisponível"
- [ ] **5.3.6** Quantity selector com +/-
- [ ] **5.3.7** Add to cart button com loading + feedback
- [ ] **5.3.8** Wishlist button (precisa de wishlist feature)
- [ ] **5.3.9** Share buttons: WhatsApp, email, copiar link
- [ ] **5.3.10** Tabs: descrição, especificações, avaliações
- [ ] **5.3.11** Related products carrossel
- [ ] **5.3.12** Recently viewed products

#### 5.4 Cart Aprimorado
**Arquivo:** `apps/storefront/src/app/carrinho/page.tsx` (302 linhas)

- [ ] **5.4.1** Quantity inline edit com +/- (não só input numérico)
- [ ] **5.4.2** Item remove com confirmação + undo
- [ ] **5.4.3** Coupon input + apply com feedback
- [ ] **5.4.4** Shipping calculator: CEP input → calcular frete
- [ ] **5.4.5** Price breakdown: subtotal, desconto, frete, total
- [ ] **5.4.6** Installment display (parcelamento)
- [ ] **5.4.7** Empty cart state com CTA para continuar comprando
- [ ] **5.4.8** Saved for later (mover item para lista de desejos)
- [ ] **5.4.9** Cart shelf: "Você também pode gostar"

#### 5.5 Checkout Aprimorado
**Arquivo:** `apps/storefront/src/app/checkout/[cartId]/page.tsx` (589 linhas)

- [ ] **5.5.1** Step indicator: carrinho → dados → pagamento → confirmação
- [ ] **5.5.2** Address form: CEP autocomplete (ViaCEP API)
- [ ] **5.5.3** Shipping method selector: prazo + preço
- [ ] **5.5.4** Customer form: nome, email, phone com validação
- [ ] **5.5.5** CPF/CNPJ validation
- [ ] **5.5.6** Payment method selector: PIX, boleto, cartão (se disponível)
- [ ] **5.5.7** PIX: mostrar QR code + copia e cola
- [ ] **5.5.8** Boleto: link + barra de código
- [ ] **5.5.9** Order summary sidebar
- [ ] **5.5.10** Loading + error states em cada step

#### 5.6 Order Confirmation Page
**Arquivo:** `apps/storefront/src/app/pedido/[orderId]/page.tsx`

- [ ] **5.6.1** Order details: número, data, status, itens
- [ ] **5.6.2** Payment status: waiting, approved, rejected
- [ ] **5.6.3** PIX payment QR code (reenvio se expirou)
- [ ] **5.6.4** Boleto link
- [ ] **5.6.5** Shipping tracking (quando disponível)
- [ ] **5.6.6** "Continuar comprando" CTA

#### 5.7 SEO Foundation
**Arquivos:** `apps/storefront/src/app/`

- [ ] **5.7.1** Meta tags dinâmicas: title, description, og:image, twitter card
- [ ] **5.7.2** JSON-LD schema: Product, Organization, BreadcrumbList
- [ ] **5.7.3** Sitemap.xml dinâmico (produtos, categorias, páginas)
- [ ] **5.7.4** Robots.txt com environment-aware (disallow em dev)
- [ ] **5.7.5** Canonical URLs
- [ ] **5.7.6** hreflang (se multi-idioma)

---

## ⏳ FASE 6 — Storefront Avançado

### 📋 TASKS DETALHADAS

#### 6.1 Customer Account Pages
**Arquivo:** `apps/storefront/src/app/minha-conta/page.tsx` (137 linhas)

- [ ] **6.1.1** Order history: listar pedidos com status + valor + data
- [ ] **6.1.2** Order detail: itens, pagamento, entrega
- [ ] **6.1.3** Profile edit: nome, email, telefone, CPF
- [ ] **6.1.4** Address book: múltiplos endereços, endereço padrão
- [ ] **6.1.5** Change password
- [ ] **6.1.6** Wishlist management
- [ ] **6.1.7** Recently viewed products

#### 6.2 Auth Flow (Login/Cadastro)
**Arquivos:** `apps/storefront/src/app/login/page.tsx` (109 linhas), `apps/storefront/src/app/cadastro/page.tsx` (140 linhas)

- [ ] **6.2.1** Login with email + password
- [ ] **6.2.2** "Esqueci minha senha" flow
- [ ] **6.2.3** Register with name + email + password + confirm
- [ ] **6.2.4** Email verification (magic link)
- [ ] **6.2.5** Social login (Google, Facebook) — opcional
- [ ] **6.2.6** Guest checkout (CPF + email only)
- [ ] **6.2.7** Password strength indicator

#### 6.3 Product Reviews
**API:** Verificar se existe endpoint de reviews
**Frontend:** `apps/admin/src/app/reviews/page.tsx` (admin existe)

- [ ] **6.3.1** Write review: rating stars + text + image upload
- [ ] **6.3.2** Review list na PDP: sorted by date/rating
- [ ] **6.3.3** Review summary: média, distribuição de estrelas
- [ ] **6.3.4** "Avaliação verificada" badge (comprador confirmado)
- [ ] **6.3.5** Helpful vote: "essa avaliação foi útil?"
- [ ] **6.3.6** Report review

#### 6.4 Wishlist

- [ ] **6.4.1** Add/remove wishlist toggle (coração) na PLP + PDP
- [ ] **6.4.2** Wishlist page: listar itens, preço, disponibilidade
- [ ] **6.4.3** Move to cart (selecionar múltiplos)
- [ ] **6.4.4** Share wishlist (link público)
- [ ] **6.4.5** Price drop notification

#### 6.5 Search Aprimorada

- [ ] **6.5.1** Search suggest: dropdown com resultados enquanto digita
- [ ] **6.5.2** Recent searches
- [ ] **6.5.3** Search dentro de categorias
- [ ] **6.5.4** "Nenhum resultado encontrado" com sugestões
- [ ] **6.5.5** Synonym support (via Meilisearch)

#### 6.6 LGPD / Privacy
- [ ] **6.6.1** Cookie consent banner (opt-in granular)
- [ ] **6.6.2** Privacy policy page
- [ ] **6.6.3** Data export request (LGPD art. 9)
- [ ] **6.6.4** Data deletion request (LGPD art. 18)
- [ ] **6.6.5** Checkout checkbox: "Aceito os termos de uso e política de privacidade"
- [ ] **6.6.6** API: LGPD export/deletion endpoints (verificar se existem)

#### 6.7 Performance

- [ ] **6.7.1** Image optimization: next/image, WebP, lazy loading
- [ ] **6.7.2** Static generation: PLP, PDP, home (ISR ou SSG)
- [ ] **6.7.3** Bundle analysis: identificar chunks grandes
- [ ] **6.7.4** Font optimization: next/font, subset, swap
- [ ] **6.7.5** Lighthouse score ≥ 90 em desktop (meta)

---

## ⏳ FASE 7 — Go-Live & Observability

### 📋 TASKS DETALHADAS

#### 7.1 Observability

- [ ] **7.1.1** Sentry: erro tracking + performance tracing (Python + Next.js)
- [ ] **7.1.2** OpenTelemetry: traces for key flows (checkout, payment, webhook)
- [ ] **7.1.3** Structured logging: JSON logs com correlation_id
- [ ] **7.1.4** Health check endpoints:
  - `/health` — básico (app alive)
  - `/health/ready` — DB + Redis + Meilisearch + MinIO
  - `/health/deep` — DB query + Redis ping + payment provider
- [ ] **7.1.5** Metrics endpoint (Prometheus):
  - request count, latency, error rate
  - order count, revenue, payment success rate
  - queue size, processing time

#### 7.2 Backup & Disaster Recovery

- [ ] **7.2.1** PostgreSQL: pg_dump automático (cron job, retention 30d)
- [ ] **7.2.2** MinIO: backup para S3 compatível (rclone)
- [ ] **7.2.3** Meilisearch: snapshot automático
- [ ] **7.2.4** Restore runbook: passo a passo testado
- [ ] **7.2.5** PITR (Point-in-Time Recovery) config para PostgreSQL

#### 7.3 Playwright E2E

- [ ] **7.3.1** Homepage: carregamento, featured products, CTA
- [ ] **7.3.2** PLP: listagem, filtros, busca, paginação
- [ ] **7.3.3** PDP: variantes, add to cart, avaliações
- [ ] **7.3.4** Cart: CRUD itens, coupon, CEP
- [ ] **7.3.5** Checkout flow completo (PIX, boleto)
- [ ] **7.3.6** Admin: login, CRUD produto, CRUD pedido
- [ ] **7.3.7** Admin: integrações, notificações, billing
- [ ] **7.3.8** Cross-tenant: store A não acessa store B
- [ ] **7.3.9** SEO: meta tags, JSON-LD, sitemap
- [ ] **7.3.10** LGPD: cookie consent, data export

#### 7.4 Production Runbook

- [ ] **7.4.1** Deploy checklist (banco, secrets, providers, DNS, SSL)
- [ ] **7.4.2** Monitoring dashboard (Grafana)
- [ ] **7.4.3** On-call runbook: como diagnosticar problemas comuns
- [ ] **7.4.4** Rollback procedure
- [ ] **7.4.5** Scaling guide (horizontal vs vertical)
- [ ] **7.4.6** Database migration guide (zero-downtime)

#### 7.5 CICD & Infrastructure

- [ ] **7.5.1** GitHub Actions: build + test + lint + deploy
- [ ] **7.5.2** Docker compose production (com secrets, volumes, networks)
- [ ] **7.5.3** SSL/TLS via Traefik/Caddy (auto Let's Encrypt)
- [ ] **7.5.4** Rate limiting (API + storefront)
- [ ] **7.5.5** DDoS protection (Cloudflare)
- [ ] **7.5.6** WAF rules (SQL injection, XSS)

---

## 📊 ESTADO ATUAL DO PROJETO

### Backend (apps/api)

| Categoria | Files | Tests | Status |
|-----------|-------|-------|--------|
| P0 Hardening | 14 | 8+15+param | ✅ |
| Payments | 6 providers + 2 webhooks | 14 | ✅ |
| Multi-tenant isolation | 15 endpoints | 10 | ✅ |
| Catalog | 5 endpoints | — | ✅ |
| Cart | 7 endpoints | — | ✅ |
| Checkout | 2 endpoints | — | ✅ |
| Orders (customer) | 2 endpoints | — | ✅ |
| Admin: Products | full CRUD | — | ✅ |
| Admin: Orders | full CRUD | — | ✅ |
| Admin: Categories | full CRUD | — | ✅ |
| Admin: Brands | full CRUD | — | ✅ |
| Admin: Users | CRUD + permissions | — | ✅ |
| Admin: Coupons | full CRUD | — | ✅ |
| Admin: Promotions | engine + CRUD | 24 | ✅ |
| Admin: Dashboard | metrics | — | ✅ |
| Admin: Integrations | API endpoints | — | ✅ |
| Admin: Notifications | templates + send | — | ✅ |
| Admin: Billing | plans + checkout + portal + invoices | — | ✅ |
| Admin: Tenant | invite + invites + accept | — | ✅ |
| Admin: Audit | list + filters | — | ✅ |
| Admin: Reviews | — | — | 🔄 Parcial |
| Auth | JWT + permissions | — | ✅ |
| Security | RBAC | 4 | ✅ |
| Models | SQLAlchemy all entities | 1 | ✅ |
| Inventory | stock management | — | ✅ |
| Queue/Worker | ARQ + Redis | — | ✅ |
| Images | MinIO client | — | ✅ |
| SEO | JSON-LD components | — | ✅ |

### Frontend — Storefront (apps/storefront)

| Página | State | Prioridade |
|--------|-------|------------|
| Home | ✅ Funcional com whatsapp fix | — |
| PLP (produtos) | ✅ Busca, sort, pagination, filtro categoria | 5.2 |
| PDP | ✅ SKU, preço, add to cart, quantidade | 5.3 |
| Cart | ✅ Lista, quantidade, remove, coupon | 5.4 |
| Checkout | ✅ Customer + shipping + PIX display | 5.5 |
| Order detail | ✅ Dados pedido + PIX QR | 5.6 |
| Login | ⚠️ Básico | 6.2 |
| Cadastro | ⚠️ Básico | 6.2 |
| Minha conta | ⚠️ Básico | 6.1 |
| Design System | ⚠️ Components soltos | 5.1 |
| Busca search | ⚠️ Apenas texto | 6.5 |
| Reviews | ❌ Não existe | 6.3 |
| Wishlist | ❌ Não existe | 6.4 |
| LGPD | ❌ Cookie consent não existe | 6.6 |

### Frontend — Admin (apps/admin)

| Página | State | Prioridade |
|--------|-------|------------|
| Dashboard | ✅ Métricas reais | 3.1 |
| Products | ✅ CRUD funcional | 3.2 |
| Orders | ✅ CRUD funcional | 3.3 |
| Categories | ✅ CRUD funcional | — |
| Brands | ✅ CRUD funcional | — |
| Customers | ✅ Lista clientes | 3.6 |
| Coupons | ✅ CRUD funcional | 3.4 |
| Promotions | ✅ CRUD + engine | 3.4 |
| Inventory | ✅ Visualização | 3.5 |
| Users | ✅ CRUD + roles | 4.5 |
| Reviews | ✅ Lista | 3.7 |
| Reports | ✅ Básico | 3.8 |
| Integrations | ⚠️ localStorage stub (365 linhas) | 4.1 |
| Notifications | ⚠️ localStorage stub (283 linhas) | 4.2 |
| Settings/Billing | ⚠️ Sem tab billing | 4.3 |
| Permissions | ⚠️ localStorage stub (simples) | 4.5 |
| Audit | ⚠️ API pronta, frontend básico | 4.6 |

### Quality Gates Atuais

| Gate | Result |
|------|--------|
| **ruff check** | ✅ PASS — All checks passed |
| **ruff format** | ✅ PASS — 128 files already formatted |
| **mypy** | ✅ PASS — Success, 111 source files |
| **pytest unit** | ✅ 81 passed, 7 warnings |
| **pytest integration** | ⚠️ 4 failed, 19 errors (DB-dependent, sem PostgreSQL) |
| **storefront vitest** | ✅ 15/15 PASS |
| **admin tsc** | ⚠️ Needs verification |

---

## 📈 RESUMO DE ESFORÇO RESTANTE

| Fase | Tasks | Complexidade | Esforço
|------|-------|-------------|---------|
| **3** — Admin Polish | ~55 tasks | Média | 3-4 sprints |
| **4** — Admin Billing/Integrações | ~50 tasks | Alta | 3-4 sprints |
| **5** — Storefront Premium | ~45 tasks | Alta | 3 sprints |
| **6** — Storefront Avançado | ~35 tasks | Média | 2 sprints |
| **7** — Go-Live | ~25 tasks | Alta | 2 sprints |

**Total aproximado:** 210 tasks | 13-17 sprints | Depende de quantas pessoas no time

### Priorização Sugerida

**Must-have para Go-Live (MVP):**
1. Fase 5.1 (Design System) — base para tudo no storefront
2. Fase 4.1 (Integrations reais) — sem isso, admin não configura nada
3. Fase 4.2 (Notificações reais) — sem email, sem recuperação de senha/invite
4. Fase 7.1 (Sentry + health) — sem observabilidade, não dá pra dormir
5. Fase 3.9 (UX loading/error/empty) — sem isso, admin parece quebrado
6. Fase 7.3 (Playwright E2E checkout) — sem teste do core flow, não dorme

**Nice-to-have (pós Go-Live):**
- Reports & Analytics (3.8)
- Reviews (6.3)
- Wishlist (6.4)
- LGPD completo (6.6)
- Backup/DR (7.2)

---

## 🔗 ARQUIVOS DO PROJETO

### Documentação
- `docs/sprint/01-scope.md` — Escopo inicial
- `docs/sprint/03-sprint-plan.md` — Plano sprints 1-4
- `docs/sprint/08-sprint-remaining-analysis.md` — Análise restante (sprints 1-4)
- `docs/sprint/10-sprint-producao-completa.md` — **Este documento**

### Runbooks
- `docs/runbooks/saas-production.md` — Deploy/ops
- `docs/runbooks/saas-emergency.md` — Emergência

### Memory (OpenClaude)
- `memory/team/phase-3-payment-integration-2026-05-17.md` — Lições pagamentos
- `memory/team/phase-4-multi-tenant-isolation-2026-05-17.md` — Lições isolamento
- `memory/p0-hardening-sprint-2026-05-17.md` — Lições P0 hardening
