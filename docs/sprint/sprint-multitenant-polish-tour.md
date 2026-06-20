# Sprint: Multi-Tenant, Admin Registration & Visual Polish + Tour

> **Objetivo**: Implementar infraestrutura multi-tenant completa, fluxo de auto-registro de admin/lojista, tour interativo de onboarding, e polimento visual premium em todo o admin panel.

**Duração**: 4 semanas (8 épicos, ~140 tasks)
**Stack**: Next.js 14 · React 18 · Tailwind 3.4 · Recharts · Zod · React Hook Form · TanStack Query · FastAPI · SQLAlchemy · Redis · MinIO · Stripe · Playwright
**Design System**: Monochrome + Signal Green · Bricolage Grotesque + Hanken Grotesk + JetBrains Mono

---

## Sumário

- [Épico 1 — Multi-Tenant Backend (API & DB)](#épico-1--multi-tenant-backend-api--db)
- [Épico 2 — Admin Self-Registration & Auth](#épico-2--admin-self-registration--auth)
- [Épico 3 — Stripe Billing & Webhooks](#épico-3--stripe-billing--webhooks)
- [Épico 4 — Onboarding Wizard (Unificado)](#épico-4--onboarding-wizard-unificado)
- [Épico 5 — Tour Interativo (Guided Tour)](#épico-5--tour-interativo-guided-tour)
- [Épico 6 — Visual Polish & Design System](#épico-6--visual-polish--design-system)
- [Épico 7 — Responsividade, Dark Mode & Acessibilidade](#épico-7--responsividade-dark-mode--acessibilidade)
- [Épico 8 — Testes E2E, QA & Definition of Done](#épico-8--testes-e2e-qa--definition-of-done)
- [Riscos & Mitigações](#riscos--mitigações)

---

## Épico 1 — Multi-Tenant Backend (API & DB)

> Infraestrutura completa: CRUD de Tenant, Store, membros, convites, feature flags, entitlements, e transferência de ownership.

### 1.1 — Tenant CRUD API

| Done | # | Task | Arquivo(s) | Critério de aceite |
|:---:| --- | ------ | ----------- | ------------------- |
| [x] | 1.1.1 | `POST /admin/tenants` — criar tenant com name, slug (auto-generate se vazio). Validar slug único. Retorna tenant criado | `apps/api/src/api/v1/admin/tenant.py` | Tenant criado no DB, slug único enforced |
| [x] | 1.1.2 | `PATCH /admin/tenants/{id}` — atualizar name, slug, settings. Owner-only. Slug change valida unicidade | `tenant.py` | Update funcional, validação de slug |
| [x] | 1.1.3 | `DELETE /admin/tenants/{id}` — soft-delete (is_active=false). Owner-only. Cascata: desativa stores, subscriptions. Audit log | `tenant.py` | Soft-delete com cascata, audit registrado |
| [x] | 1.1.4 | `GET /admin/tenants/{id}` — detalhes completos: tenant + stores[] + members[] + subscription + usage stats | `tenant.py` | Retorna payload completo |
| [x] | 1.1.5 | Pydantic schemas: `TenantCreate`, `TenantUpdate`, `TenantDetail`, `TenantListItem` | `apps/api/src/api/v1/schemas/tenant.py` (novo) | Schemas tipados com validação |
| [x] | 1.1.6 | Middleware: `require_tenant_owner` dependency para rotas owner-only | `apps/api/src/api/v1/dependencies/tenant.py` | Dependency reutilizável |

### 1.2 — Store CRUD API

| Done | # | Task | Arquivo(s) | Critério de aceite |
|:---:| --- | ------ | ----------- | ------------------- |
| [x] | 1.2.1 | `POST /admin/stores` — criar store dentro do tenant. Validar slug único global. Verificar entitlement `max_stores` | `apps/api/src/api/v1/admin/stores.py` | Store criada, limite verificado, slug único |
| [x] | 1.2.2 | `PATCH /admin/stores/{id}` — atualizar name, slug, domain, currency, timezone. Owner/admin only | `stores.py` | Update com validação |
| [x] | 1.2.3 | `DELETE /admin/stores/{id}` — soft-delete (is_active=false). Impedir delete da última store ativa | `stores.py` | Soft-delete, proteção última store |
| [x] | 1.2.4 | `GET /admin/stores` — listar stores do tenant com métricas: products count, orders count, last_order_at | `stores.py` | Lista com métricas |
| [x] | 1.2.5 | Pydantic schemas: `StoreCreate`, `StoreUpdate`, `StoreDetail` com métricas | `apps/api/src/api/v1/schemas/store.py` (novo) | Schemas completos |
| [x] | 1.2.6 | Verificação de entitlement `max_stores` antes de criar store — `check_store_limit(db, tenant_id)` | `apps/api/src/domain/entitlements.py` (novo) | Limite enforced via entitlement |

### 1.3 — Convite de Membros (Invite Flow)

| Done | # | Task | Arquivo(s) | Critério de aceite |
|:---:| --- | ------ | ----------- | ------------------- |
| [x] | 1.3.1 | Migration: `invite_tokens` table — `id, tenant_id, email, role, token(unique), invited_by, expires_at, accepted_at, created_at` | `apps/api/src/infrastructure/db/models.py`, migration file | Tabela criada, token indexado |
| [x] | 1.3.2 | `POST /admin/users/invite` — refactor: gerar token seguro (32 bytes hex), persistir em `invite_tokens`, expiração 7 dias. Verificar `max_users` entitlement | `users.py` | Token persistido, expiração, limite checked |
| [x] | 1.3.3 | `GET /admin/invites` — listar convites pendentes (não aceitos, não expirados) do tenant | `users.py` | Lista de convites pendentes |
| [x] | 1.3.4 | `DELETE /admin/invites/{id}` — revogar convite pendente | `users.py` | Convite revogado |
| [x] | 1.3.5 | `POST /auth/accept-invite` — endpoint público. Valida token, cria user (se não existe), cria TenantMember, marca accepted_at | `apps/api/src/api/v1/auth.py` | Convite aceito, membro criado |
| [x] | 1.3.6 | Email template de convite — HTML template com nome do tenant, role, botão "Aceitar Convite", expiração | `apps/api/src/services/email_templates/` (novo) | Email enviado via SMTP dinâmico |
| [x] | 1.3.7 | Frontend: tela `/auth/accept-invite?token=...` — formulário de set password (se user novo) ou auto-join (se user existe) | `apps/admin/src/app/auth/accept-invite/page.tsx` (novo) | Tela funcional, UX clara |

### 1.4 — Feature Flags API

| Done | # | Task | Arquivo(s) | Critério de aceite |
|:---:| --- | ------ | ----------- | ------------------- |
| [x] | 1.4.1 | `GET /admin/feature-flags` — listar flags do tenant com status (enabled/disabled) e rules | `apps/api/src/api/v1/admin/feature_flags.py` (novo) | Lista de flags |
| [x] | 1.4.2 | `PUT /admin/feature-flags/{key}` — upsert flag (enabled, rules JSON). Audit log | `feature_flags.py` | Flag criada/atualizada |
| [x] | 1.4.3 | `DELETE /admin/feature-flags/{key}` — remover override (volta ao default do plano) | `feature_flags.py` | Flag removida |
| [x] | 1.4.4 | Montar em `router.py` com prefix `/feature-flags` | `router.py` | Rota montada |

### 1.5 — Entitlements Enforcement

| Done | # | Task | Arquivo(s) | Critério de aceite |
|:---:| --- | ------ | ----------- | ------------------- |
| [x] | 1.5.1 | `check_entitlement(db, tenant_id, feature_key)` — verificar Entitlement table primeiro, fallback para Plan.features JSON | `apps/api/src/domain/entitlements.py` | Dual check: entitlement → plan JSON |
| [x] | 1.5.2 | `increment_usage(db, tenant_id, feature_key)` — incrementar `current_value` no Entitlement | `entitlements.py` | Uso incrementado atomicamente |
| [x] | 1.5.3 | Integrar `check_entitlement` em: `POST /products` (max_products), `POST /stores` (max_stores), `POST /users` (max_users), `POST /orders` (max_orders_month) | Múltiplos arquivos | Limits enforced em todas rotas de criação |
| [x] | 1.5.4 | `GET /admin/usage` — retornar uso atual vs limites para cada entitlement | `apps/api/src/api/v1/admin/usage.py` | Endpoint de uso funcional |
| [x] | 1.5.5 | Reset mensal de `max_orders_month` — scheduled task ou check lazy | `entitlements.py` | Orders/month reseta mensalmente |

### 1.6 — Transferência de Ownership

| Done | # | Task | Arquivo(s) | Critério de aceite |
|:---:| --- | ------ | ----------- | ------------------- |
| [x] | 1.6.1 | `POST /admin/tenants/{id}/transfer-ownership` — body: `{new_owner_id}`. Valida: new_owner é member do tenant, current user é owner. Troca roles | `tenant.py` | Ownership transferido, audit log |
| [x] | 1.6.2 | Confirmation via email — owner atual recebe email de confirmação com token de 1h. Transfer só executa após confirmar | `tenant.py`, email service | Email de confirmação, token seguro |
| [x] | 1.6.3 | Frontend: modal de transferência no `/configuracoes` — select member, confirmação clara com warning | `apps/admin/src/app/configuracoes/page.tsx` | Modal funcional com warning vermelho |

---

## Épico 2 — Admin Self-Registration & Auth

> Qualquer pessoa pode se registrar como lojista. Fluxo completo: register → cria Tenant + Store → Owner → trial 20 dias.

### 2.1 — Backend: Registration Flow

| Done | # | Task | Arquivo(s) | Critério de aceite |
|:---:| --- | ------ | ----------- | ------------------- |
| [x] | 2.1.1 | `POST /auth/register-admin` — novo endpoint. Body: `{name, email, password, store_name, store_slug?}`. Cria: User(is_admin=true, role=owner) → Tenant(name=store_name) → Store(slug) → TenantMember(role=owner) → Subscription(trial, plan=Growth, 20 dias) | `apps/api/src/api/v1/auth.py` | Fluxo atômico: user + tenant + store + member + trial subscription em 1 transaction |
| [x] | 2.1.2 | Slug auto-generation — se `store_slug` vazio, gerar de `store_name` (slugify + append 4-digit random se conflito) | `auth.py` | Slug sempre válido e único |
| [x] | 2.1.3 | Email de boas-vindas — template com nome, URL do admin panel, dicas de primeiro setup, link para onboarding | `apps/api/src/services/email_templates/` | Email enviado após registro |
| [x] | 2.1.4 | Rate limiting: 3 registros por IP por hora. Redis-backed | `auth.py` | Rate limit funcional |
| [x] | 2.1.5 | Pydantic schema: `AdminRegisterRequest`, `AdminRegisterResponse` com validação (password strength, email format, store_name 3-60 chars) | `auth.py` ou schemas separado | Validação completa |

### 2.2 — Frontend: Register Page

| Done | # | Task | Arquivo(s) | Critério de aceite |
|:---:| --- | ------ | ----------- | ------------------- |
| [x] | 2.2.1 | Expandir tela de login: tab "Criar conta" → formulário: nome, email, senha, nome da loja. Password strength meter. Termos de uso checkbox | `apps/admin/src/app/login/page.tsx` | Formulário de registro completo |
| [x] | 2.2.2 | Validação client-side com Zod: `registerFormSchema` — nome (3-100), email (valid), password (8+ chars, strength score ≥ 2), store_name (3-60) | `login/page.tsx` | Validação em tempo real |
| [x] | 2.2.3 | Submit flow: POST `/auth/register-admin` → auto-login (usar tokens retornados) → redirect para `/onboarding` | `login/page.tsx` | Registro → login automático → onboarding |
| [x] | 2.2.4 | Error handling: email já existe (link para login), rate limited (countdown), server error (retry) | `login/page.tsx` | Todos os erros tratados com UX clara |
| [x] | 2.2.5 | Animação de transição login↔register — slide horizontal suave entre formulários | `login/page.tsx` | Transição fluida |
| [x] | 2.2.6 | OAuth register — permitir registro via Google/Apple. Se email não existe, criar user + tenant + store via `/auth/register-admin-oauth` | `login/page.tsx`, `auth.py` | OAuth cria conta completa |

### 2.3 — Email Verification

| Done | # | Task | Arquivo(s) | Critério de aceite |
|:---:| --- | ------ | ----------- | ------------------- |
| [x] | 2.3.1 | `POST /auth/verify-email` — endpoint que recebe token de verificação. Marca `email_verified_at` | `auth.py` | Email verificado |
| [x] | 2.3.2 | Enviar email de verificação no registro — token JWT de 24h com `type=email_verify` | `auth.py` | Email enviado automaticamente |
| [x] | 2.3.3 | `POST /auth/resend-verification` — reenviar email de verificação. Rate limit 1/min | `auth.py` | Reenvio funcional |
| [x] | 2.3.4 | Frontend: banner no topo do admin "Verifique seu email" — com botão reenviar. Desaparece após verificação | `apps/admin/src/components/layout/EmailVerificationBanner.tsx` (novo) | Banner visível até verificação |
| [x] | 2.3.5 | Frontend: tela `/auth/verify-email?token=...` — auto-verifica ao carregar, mostra sucesso/erro | `apps/admin/src/app/auth/verify-email/page.tsx` (novo) | Tela de verificação funcional |

---

## Épico 3 — Stripe Billing & Webhooks

> Integração Stripe completa: webhooks para atualizar subscription status, upgrade/downgrade flow, e portal de billing.

### 3.1 — Stripe Webhooks

| Done | # | Task | Arquivo(s) | Critério de aceite |
|:---:| --- | ------ | ----------- | ------------------- |
| [x] | 3.1.1 | `POST /webhooks/stripe` — endpoint público (sem auth). Verifica Stripe signature via `stripe.Webhook.construct_event()` | `apps/api/src/api/v1/webhooks/stripe.py` (novo) | Webhook recebe e valida eventos |
| [x] | 3.1.2 | Handler `checkout.session.completed` — atualizar Subscription status para `active`, criar Entitlements do plano | `stripe.py` | Subscription ativada após checkout |
| [x] | 3.1.3 | Handler `invoice.paid` — renovar subscription, atualizar `ends_at` | `stripe.py` | Renovação automática |
| [x] | 3.1.4 | Handler `invoice.payment_failed` — marcar subscription `past_due` | `stripe.py` | Status past_due atualizado |
| [x] | 3.1.5 | Handler `customer.subscription.deleted` — desativar subscription. Se trial, marcar expirado | `stripe.py` | Subscription desativada |
| [x] | 3.1.6 | Handler `customer.subscription.updated` — atualizar plano (upgrade/downgrade), recalcular entitlements | `stripe.py` | Entitlements atualizados |
| [x] | 3.1.7 | Idempotência — usar event ID como idempotency key (Redis set, TTL 48h) | `stripe.py` | Eventos duplicados ignorados |
| [x] | 3.1.8 | Montar webhook router em `main.py` ANTES do CSRF middleware (webhooks não têm CSRF token) | `main.py` | Webhook acessível sem CSRF |

### 3.2 — Frontend Billing Polish

| Done | # | Task | Arquivo(s) | Critério de aceite |
|:---:| --- | ------ | ----------- | ------------------- |
| [x] | 3.2.1 | Página `/assinatura` — redesign: cards de planos lado a lado, plano atual highlighted, badge "Atual", toggle mensal/anual com economia mostrada | `apps/admin/src/app/assinatura/page.tsx` | Layout de pricing cards premium |
| [x] | 3.2.2 | Comparação de features entre planos — tabela com checkmarks/limites por plano | `assinatura/page.tsx` | Feature comparison table |
| [x] | 3.2.3 | Banner de trial — dias restantes com progress bar, CTA "Assinar agora", urgência visual ≤ 3 dias (vermelho pulsante) | `assinatura/page.tsx` | Trial banner urgente |
| [x] | 3.2.4 | Usage meters — barras de progresso para cada entitlement (produtos, stores, users, orders) vs limite do plano | `assinatura/page.tsx` | Usage bars com cores (green/yellow/red) |
| [x] | 3.2.5 | Histórico de faturas — tabela com download PDF, status badge (paid/pending/failed) | `assinatura/page.tsx` | Invoice list funcional |

---

## Épico 4 — Onboarding Wizard (Unificado)

> Unificar os 2 sistemas de onboarding em 1 wizard completo. Aparece na primeira vez após registro.

### 4.1 — Unificação & Redesign

| Done | # | Task | Arquivo(s) | Critério de aceite |
|:---:| --- | ------ | ----------- | ------------------- |
| [x] | 4.1.1 | Remover `OnboardingWizard` modal overlay (sistema antigo, 4 steps). Manter apenas `/onboarding` page como fonte única | Deletar `components/onboarding/OnboardingWizard.tsx`, update `AuthWrapper` | Zero código do wizard modal antigo |
| [x] | 4.1.2 | Refatorar `/onboarding` page — dividir 761 linhas em componentes: `OnboardingLayout`, `StepStoreData`, `StepTemplate`, `StepTheme`, `StepProducts`, `StepGoLive` | `apps/admin/src/app/onboarding/page.tsx`, `components/onboarding/` | Cada step < 200 linhas |
| [x] | 4.1.3 | Step progress indicator — barra superior com steps nomeados, step atual com animação pulse, steps futuros dimmed | `components/onboarding/OnboardingLayout.tsx` | Progress bar visual premium |
| [x] | 4.1.4 | Persistência server-side — `PATCH /admin/tenant/onboarding-progress` salva step atual + data parcial no Tenant.settings JSON | `tenant.py`, components | Progress sobrevive logout |

### 4.2 — Step 1: Dados da Loja

| Done | # | Task | Arquivo(s) | Critério de aceite |
|:---:| --- | ------ | ----------- | ------------------- |
| [x] | 4.2.1 | Formulário: nome da loja, CNPJ/CPF (com máscara), telefone (com máscara BR), endereço (CEP com auto-fill via ViaCEP) | `components/onboarding/StepStoreData.tsx` | Todos os campos com validação e máscaras |
| [x] | 4.2.2 | Upload de logo — `ImageUploader` com crop circular, preview, sugestão de dimensão (400x400) | `StepStoreData.tsx` | Logo upload com crop funcional |
| [x] | 4.2.3 | Validação Zod em tempo real — feedback inline, botão "Próximo" desabilitado até válido | `StepStoreData.tsx` | Validação completa, UX clara |

### 4.3 — Step 2: Template da Loja

| Done | # | Task | Arquivo(s) | Critério de aceite |
|:---:| --- | ------ | ----------- | ------------------- |
| [x] | 4.3.1 | Grid de templates visuais — cards com preview mockup, nome, descrição curta. Hover: scale-up + shadow | `components/onboarding/StepTemplate.tsx` | Grid responsivo, hover effects |
| [x] | 4.3.2 | Ao selecionar template, mostrar preview expandido com detalhes (layout, features incluídas) | `StepTemplate.tsx` | Preview detalhado |
| [x] | 4.3.3 | Salvar template selecionado no Store.settings | `StepTemplate.tsx` | Template persistido |

### 4.4 — Step 3: Tema & Cores

| Done | # | Task | Arquivo(s) | Critério de aceite |
|:---:| --- | ------ | ----------- | ------------------- |
| [x] | 4.4.1 | Paletas predefinidas (6 presets) — cards com amostra de cores, nome, preview mini da storefront | `components/onboarding/StepTheme.tsx` | 6 paletas visuais |
| [x] | 4.4.2 | Custom color picker — hex input + color wheel, preview ao vivo do template selecionado | `StepTheme.tsx` | Color picker funcional com live preview |
| [x] | 4.4.3 | Dark/light mode toggle para storefront — preview de ambos | `StepTheme.tsx` | Toggle com preview |
| [x] | 4.4.4 | Salvar tema no Store.settings.appearance | `StepTheme.tsx` | Tema persistido |

### 4.5 — Step 4: Primeiro Produto

| Done | # | Task | Arquivo(s) | Critério de aceite |
|:---:| --- | ------ | ----------- | ------------------- |
| [x] | 4.5.1 | Formulário simplificado de produto — nome, preço, foto, descrição curta. Sem campos avançados | `components/onboarding/StepProducts.tsx` | Criação rápida de produto |
| [x] | 4.5.2 | Preview card do produto — como vai aparecer na storefront (usando template/tema escolhido) | `StepProducts.tsx` | Preview realista |
| [x] | 4.5.3 | Opção "Pular" — skip produto, criar depois. Texto encorajador | `StepProducts.tsx` | Skip funcional |
| [x] | 4.5.4 | Após criar, mostrar mini-celebração (confetti + "Produto criado!") | `StepProducts.tsx` | Micro-celebração |

### 4.6 — Step 5: Go Live & Checklist

| Done | # | Task | Arquivo(s) | Critério de aceite |
|:---:| --- | ------ | ----------- | ------------------- |
| [x] | 4.6.1 | Checklist visual — items com ✓/✗ dinâmico: loja configurada, template escolhido, produto adicionado, pagamento configurado, email verificado | `components/onboarding/StepGoLive.tsx` | Checklist dinâmica |
| [x] | 4.6.2 | Botão "Publicar Loja" — ativa a store, marca `onboarding_completed_at` no user | `StepGoLive.tsx` | Publicação funcional |
| [x] | 4.6.3 | Celebração final — confetti + mensagem de parabéns + link para visitar storefront + CTA "Começar a usar o painel" | `StepGoLive.tsx` | Celebração premium |
| [x] | 4.6.4 | Redirect após celebração → dashboard com tour interativo auto-start | `StepGoLive.tsx` | Transição wizard → tour |

---

## Épico 5 — Tour Interativo (Guided Tour)

> Tour step-by-step que ensina o lojista a usar o admin panel. Tooltips highlight elementos da UI.

### 5.1 — Tour Engine

| Done | # | Task | Arquivo(s) | Critério de aceite |
|:---:| --- | ------ | ----------- | ------------------- |
| [x] | 5.1.1 | Componente `TourProvider` — context provider que gerencia tour state: current step, active tour, visibility | `apps/admin/src/components/tour/TourProvider.tsx` (novo) | Context funcional |
| [x] | 5.1.2 | Componente `TourStep` — tooltip posicionado (top/bottom/left/right) com: título, descrição, step counter ("2 de 8"), botões Anterior/Próximo/Pular | `components/tour/TourStep.tsx` (novo) | Tooltip posicionável com navegação |
| [x] | 5.1.3 | Componente `TourOverlay` — backdrop escuro com spotlight/cutout no elemento alvo. Scroll automático até o elemento | `components/tour/TourOverlay.tsx` (novo) | Spotlight com scroll-into-view |
| [x] | 5.1.4 | Componente `TourHighlight` — borda pulsante (green glow) ao redor do elemento alvo | `components/tour/TourHighlight.tsx` (novo) | Borda animada |
| [x] | 5.1.5 | Hook `useTour()` — `startTour(tourId)`, `nextStep()`, `prevStep()`, `skipTour()`, `completeTour()` | `apps/admin/src/hooks/useTour.ts` (novo) | Hook funcional |
| [x] | 5.1.6 | Persistência — tours completos salvos em localStorage (`fastshopping_tours_completed`) + `PATCH /admin/users/{id}/preferences` para sync server | `useTour.ts` | Tours não repetem |
| [x] | 5.1.7 | Keyboard navigation — ←/→ para prev/next, Esc para skip, Enter para ação | `TourProvider.tsx` | Navegação por teclado |
| [x] | 5.1.8 | Animação de transição entre steps — tooltip faz slide suave de um elemento ao outro | `TourStep.tsx` | Transição fluida |

### 5.2 — Tour: Primeiro Acesso

| Done | # | Task | Arquivo(s) | Critério de aceite |
|:---:| --- | ------ | ----------- | ------------------- |
| [x] | 5.2.1 | Step 1: Sidebar — "Este é o menu principal. Acesse todas as seções do painel aqui." Highlight: sidebar nav | Config tour | Tooltip na sidebar |
| [x] | 5.2.2 | Step 2: Dashboard — "Aqui você vê métricas da sua loja: receita, pedidos, clientes." Highlight: metric cards | Config tour | Tooltip nos cards |
| [x] | 5.2.3 | Step 3: Produtos — "Clique em Produtos para adicionar seu catálogo." Highlight: nav item Produtos | Config tour | Tooltip no nav item |
| [x] | 5.2.4 | Step 4: Pedidos — "Gerencie todos os pedidos aqui." Highlight: nav item Pedidos | Config tour | Tooltip no nav item |
| [x] | 5.2.5 | Step 5: Configurações — "Personalize sua loja: pagamento, frete, aparência." Highlight: nav item Configurações | Config tour | Tooltip no nav item |
| [x] | 5.2.6 | Step 6: Command Palette — "Use ⌘K para buscar qualquer coisa rapidamente." Highlight: ⌘K trigger | Config tour | Tooltip no trigger ⌘K |
| [x] | 5.2.7 | Step 7: Store Switcher — "Se tiver múltiplas lojas, alterne entre elas aqui." Highlight: StoreSwitcher | Config tour | Tooltip no switcher |
| [x] | 5.2.8 | Step 8: Conclusão — "Tudo pronto! Explore o painel à vontade. Você pode rever este tour em Configurações." CTA: "Começar" | Config tour | Mensagem final com CTA |

### 5.3 — Tours Contextuais (Secundários)

| Done | # | Task | Arquivo(s) | Critério de aceite |
|:---:| --- | ------ | ----------- | ------------------- |
| [x] | 5.3.1 | Tour "Criar Produto" — auto-trigger na primeira visita a `/produtos`. 5 steps: formulário, fotos, preço, estoque, publicar | Config tour | Tour de produtos |
| [x] | 5.3.2 | Tour "Gerenciar Pedido" — auto-trigger na primeira visita a `/pedidos`. 4 steps: lista, filtros, detalhes, status update | Config tour | Tour de pedidos |
| [x] | 5.3.3 | Tour "Configurar Pagamento" — auto-trigger na primeira visita a `/configuracoes`. 3 steps: PIX, gateway, testar | Config tour | Tour de configurações |
| [x] | 5.3.4 | Botão "Rever Tour" no menu de ajuda (?) — dropdown com lista de tours disponíveis | `components/layout/HelpMenu.tsx` (novo) | Re-trigger de tours |

---

## Épico 6 — Visual Polish & Design System

> Polimento premium em todo o admin panel. Micro-animações, transições, skeleton states, empty states, componentização.

### 6.1 — Design System Refinements

| Done | # | Task | Arquivo(s) | Critério de aceite |
|:---:| --- | ------ | ----------- | ------------------- |
| [x] | 6.1.1 | Page transition — wrapper com fade+slideUp (150ms) ao trocar de página via Next.js layout | `app/layout.tsx` | Transição suave entre páginas |
| [x] | 6.1.2 | Micro-animação: botões — scale 0.97 no `active`, transition 150ms. Todos os `.btn-*` | `globals.css` | Press feedback em botões |
| [x] | 6.1.3 | Micro-animação: cards — hover lift (translateY -2px + shadow-md), transition 200ms | `globals.css` | Cards hover com lift |
| [x] | 6.1.4 | Micro-animação: toggles/switches — bounce overshoot (cubic-bezier), transition 250ms | `globals.css` | Toggle com bounce |
| [x] | 6.1.5 | Micro-animação: tabela rows — fade-in staggered (cada row 30ms delay), highlight row recém-criada (green pulse 2s) | `globals.css` | Table rows animados |
| [x] | 6.1.6 | Focus states premium — green ring + subtle glow (box-shadow 0 0 0 4px green-100/30) em todos inputs/buttons | `globals.css` | Focus states consistentes |
| [x] | 6.1.7 | Scrollbar custom — thin, ink-200 track, ink-400 thumb, rounded. `::-webkit-scrollbar` + Firefox `scrollbar-*` | `globals.css` | Scrollbar premium |

### 6.2 — Dashboard Split & Polish

| Done | # | Task | Arquivo(s) | Critério de aceite |
|:---:| --- | ------ | ----------- | ------------------- |
| [x] | 6.2.1 | Split `page.tsx` (1267 lines) em componentes: `MetricCards`, `RevenueChart`, `RecentOrders`, `FunnelChart`, `GrowthActions`, `QuickStats` | `app/page.tsx`, `components/dashboard/` | Cada componente < 200 linhas |
| [x] | 6.2.2 | MetricCards — animação countUp nos números, sparkline mini-chart, comparação vs período anterior (↑12% verde, ↓5% vermelho) | `components/dashboard/MetricCards.tsx` | CountUp + sparklines + trend |
| [x] | 6.2.3 | RevenueChart — tooltip hover premium com detalhes formatados (R$ XX.XXX,XX), crosshair, gradient fill under line | `components/dashboard/RevenueChart.tsx` | Chart premium |
| [x] | 6.2.4 | RecentOrders — skeleton loading, status badges coloridos, click → drawer com detalhes do pedido | `components/dashboard/RecentOrders.tsx` | Orders com drawer |
| [x] | 6.2.5 | GrowthActions — cards com ícone, título, descrição, CTA button. Aparece quando loja é nova (< 5 produtos, etc.) | `components/dashboard/GrowthActions.tsx` | Actions contextuais |
| [x] | 6.2.6 | Dashboard greeting — "Bom dia, {nome}!" com emoji baseado na hora, frase motivacional rotativa | `components/dashboard/DashboardHeader.tsx` | Greeting personalizado |

### 6.3 — Skeleton & Loading States

| Done | # | Task | Arquivo(s) | Critério de aceite |
|:---:| --- | ------ | ----------- | ------------------- |
| [x] | 6.3.1 | Skeleton para cada página — Table skeleton (rows shimmer), Form skeleton (input placeholders), Card grid skeleton | `components/ui/Skeletons.tsx` | 3 variantes de skeleton |
| [x] | 6.3.2 | Garantir TODA página tem `loading.tsx` com skeleton adequado | Todas as pastas de route | Zero blank loading states |
| [x] | 6.3.3 | Suspense boundaries — React Suspense wrapping cada seção do dashboard independentemente | `app/page.tsx` | Seções carregam independentemente |
| [x] | 6.3.4 | Optimistic updates — mutations de tabela (delete, status change) aplicam otimisticamente via TanStack Query | Múltiplos arquivos | UX sem delay em ações |

### 6.4 — Empty States com Ilustrações

| Done | # | Task | Arquivo(s) | Critério de aceite |
|:---:| --- | ------ | ----------- | ------------------- |
| [x] | 6.4.1 | SVG ilustrações para: "sem produtos", "sem pedidos", "sem clientes", "sem resultados de busca", "erro de carregamento" | `components/ui/illustrations/` (novo) | 5 SVGs line-art, estilo brand |
| [x] | 6.4.2 | `AdminEmptyState` — update: usar SVG illustration, título, descrição, CTA button primário | `components/ui/AdminEmptyState.tsx` | Empty state premium com CTA |
| [x] | 6.4.3 | Integrar empty states em: `/produtos`, `/pedidos`, `/clientes`, `/cupons`, `/promocoes`, `/reviews`, `/marcas`, `/categorias` | Múltiplas `page.tsx` | Todas as listas com empty state |

### 6.5 — Componentização & Types

| Done | # | Task | Arquivo(s) | Critério de aceite |
|:---:| --- | ------ | ----------- | ------------------- |
| [x] | 6.5.1 | Extrair types para `src/types/` — `product.ts`, `order.ts`, `customer.ts`, `tenant.ts`, `user.ts`, `common.ts` (pagination, API response) | `apps/admin/src/types/` | Types compartilhados extraídos |
| [x] | 6.5.2 | Criar `types/api.ts` — types de response genéricos: `PaginatedResponse<T>`, `ApiError`, `ApiSuccess<T>` | `types/api.ts` | Generic API types |
| [x] | 6.5.3 | Refatorar `lib/api.ts` — usar generics: `api.get<PaginatedResponse<Product>>()` | `lib/api.ts` | API client tipado |
| [x] | 6.5.4 | Barrel exports — `types/index.ts` com re-exports | `types/index.ts` | Import limpo |

---

## Épico 7 — Responsividade, Dark Mode & Acessibilidade

> Mobile-first responsivo, dark mode completo, e acessibilidade A11y AAA.

### 7.1 — Responsividade Mobile

| Done | # | Task | Arquivo(s) | Critério de aceite |
|:---:| --- | ------ | ----------- | ------------------- |
| [x] | 7.1.1 | `MobileSidebar` — redesign: bottom sheet (swipe-up) ao invés de hamburger dropdown. Gesture support | `components/layout/MobileSidebar.tsx` | Bottom sheet com gesture |
| [x] | 7.1.2 | Dashboard mobile — stack cards verticalmente, charts full-width, touch-friendly chart tooltips | `components/dashboard/` | Dashboard usável em mobile |
| [x] | 7.1.3 | Tabelas responsivas — cards em mobile (< 768px) ao invés de table layout. Cada "row" vira card compacto | Múltiplos arquivos | Tabelas → cards em mobile |
| [x] | 7.1.4 | Forms responsivos — inputs full-width em mobile, labels acima do input, botões sticky no bottom | Múltiplos arquivos | Forms usáveis em touch |
| [x] | 7.1.5 | Modals responsivos — full-screen em mobile (< 640px), bottom-sheet em tablet | `ConfirmModal.tsx`, `Drawer.tsx` | Modals adaptáveis |
| [x] | 7.1.6 | Touch targets — garantir min 44x44px em todos os interactive elements | Global audit | Zero targets < 44px |

### 7.2 — Dark Mode

| Done | # | Task | Arquivo(s) | Critério de aceite |
|:---:| --- | ------ | ----------- | ------------------- |
| [ ] | 7.2.1 | Dark mode tokens — definir todas variáveis em `:root[data-theme="dark"]`. Backgrounds: ink-950→ink-900, text: ink-50, cards: ink-900/80, borders: ink-700 | `globals.css` | Tokens dark completos |
| [ ] | 7.2.2 | Theme toggle — botão no topbar (Sol/Lua icon), persiste em localStorage + sync com `@fastshopping/ui` theme system | `components/layout/Topbar.tsx` | Toggle funcional, persistente |
| [ ] | 7.2.3 | Auto-detect — respeitar `prefers-color-scheme` do sistema como default | `app/layout.tsx` | Auto-detect funcional |
| [ ] | 7.2.4 | Charts dark — Recharts com cores adaptadas para dark mode (eixos, grid, tooltips) | `components/dashboard/` | Charts legíveis em dark |
| [ ] | 7.2.5 | Imagens/illustrations — SVGs com `currentColor`, fotos com overlay sutil em dark | Global | Imagens adaptam ao tema |
| [ ] | 7.2.6 | Audit visual — verificar TODA página em dark mode, corrigir bleeding/contrast issues | Global audit | Zero issues visuais em dark |

### 7.3 — Acessibilidade (A11y)

| Done | # | Task | Arquivo(s) | Critério de aceite |
|:---:| --- | ------ | ----------- | ------------------- |
| [ ] | 7.3.1 | ARIA labels — todos os interactive elements com `aria-label` ou `aria-labelledby` adequado | Global audit | Axe scan: zero violations |
| [x] | 7.3.2 | Screen reader announcements — `aria-live="polite"` para toasts, loading states, form errors | `ToastContainer.tsx`, forms | Announcements funcionais |
| [ ] | 7.3.3 | Keyboard navigation completa — Tab order lógico em todas as páginas, Esc fecha modals/drawers | Global audit | Navegação completa via keyboard |
| [ ] | 7.3.4 | Color contrast — WCAG AA (4.5:1 text, 3:1 UI) em light E dark mode | Global audit | Contrast ratio AA+ |
| [x] | 7.3.5 | Reduced motion — `prefers-reduced-motion: reduce` desativa animações, transições usam `0ms` | `globals.css` | Todas animações respeitam |
| [x] | 7.3.6 | Focus trap — modals, drawers, dropdowns com focus trap completo | UI components | Focus não escapa |

---

## Épico 8 — Testes E2E, QA & Definition of Done

> Cobertura E2E completa das novas features. Build limpo. Performance verified.

### 8.1 — Testes E2E: Multi-Tenant & Registration

| Done | # | Task | Arquivo(s) | Critério de aceite |
|:---:| --- | ------ | ----------- | ------------------- |
| [ ] | 8.1.1 | E2E: Register admin → cria tenant + store → redirect onboarding | `apps/admin/e2e/06-register-admin.spec.ts` (novo) | Fluxo completo green |
| [ ] | 8.1.2 | E2E: Register → validações (email duplicado, password fraco, rate limit) | `06-register-admin.spec.ts` | Error paths cobertos |
| [ ] | 8.1.3 | E2E: Invite member → email sent → accept invite → new member appears | `apps/admin/e2e/07-invite-member.spec.ts` (novo) | Invite flow green |
| [ ] | 8.1.4 | E2E: Store CRUD (create, edit settings, delete protection) | `apps/admin/e2e/08-store-crud.spec.ts` (novo) | Store CRUD green |
| [ ] | 8.1.5 | E2E: Tenant settings (rename, transfer ownership warning) | `apps/admin/e2e/09-tenant-settings.spec.ts` (novo) | Tenant settings green |

### 8.2 — Testes E2E: Onboarding & Tour

| Done | # | Task | Arquivo(s) | Critério de aceite |
|:---:| --- | ------ | ----------- | ------------------- |
| [ ] | 8.2.1 | E2E: Onboarding wizard — 5 steps completos, cada step valida persistência | `apps/admin/e2e/10-onboarding.spec.ts` (novo) | Onboarding 5/5 steps green |
| [ ] | 8.2.2 | E2E: Tour interativo — steps navegáveis, skip funcional, tour não repete | `apps/admin/e2e/11-guided-tour.spec.ts` (novo) | Tour flow green |
| [ ] | 8.2.3 | E2E: Tour re-trigger via Help menu | `11-guided-tour.spec.ts` | Re-trigger funcional |

### 8.3 — Testes E2E: Billing

| Done | # | Task | Arquivo(s) | Critério de aceite |
|:---:| --- | ------ | ----------- | ------------------- |
| [ ] | 8.3.1 | E2E: Billing page — planos visíveis, toggle mensal/anual, usage meters | `apps/admin/e2e/12-billing.spec.ts` (novo) | Billing page green |
| [ ] | 8.3.2 | API test: Stripe webhook — mock events, verify subscription update | `tests/api/test_stripe_webhook.py` (novo) | Webhook handler tested |

### 8.4 — QA & Performance

| Done | # | Task | Arquivo(s) | Critério de aceite |
|:---:| --- | ------ | ----------- | ------------------- |
| [x] | 8.4.1 | `npm run build` — zero errors, zero warnings | CI | Build limpo |
| [ ] | 8.4.2 | Lighthouse audit — Performance ≥ 90, Accessibility ≥ 95, Best Practices ≥ 90, SEO ≥ 90 | Lighthouse report | Scores atingidos |
| [ ] | 8.4.3 | Bundle analysis — verificar se tour library não inflou bundle (< 15KB gzipped para tour components) | Build output | Bundle controlado |
| [ ] | 8.4.4 | Dark mode visual QA — screenshot test de cada página em light + dark | Playwright visual | Zero regressions visuais |
| [ ] | 8.4.5 | Mobile visual QA — screenshot test de cada página em viewport 375px + 768px | Playwright visual | Zero issues mobile |
| [ ] | 8.4.6 | A11y audit — Axe DevTools scan em todas as páginas: zero critical/serious violations | Axe report | Zero violations |
| [ ] | 8.4.7 | All existing E2E specs still green (regression) | `npx playwright test` | Zero regressions |

---

## Definition of Done

| # | Critério | Status |
|---|----------|--------|
| 1 | Todas tasks dos 8 épicos marcadas `[x]` | [ ] |
| 2 | `npm run build` — zero errors/warnings em `apps/admin` | [ ] |
| 3 | `npx playwright test` — todos os specs green (novos + existentes) | [ ] |
| 4 | Lighthouse scores: Perf ≥ 90, A11y ≥ 95, BP ≥ 90, SEO ≥ 90 | [ ] |
| 5 | Axe scan: zero critical/serious violations | [ ] |
| 6 | Dark mode: todas as páginas verificadas visualmente | [ ] |
| 7 | Mobile: todas as páginas testadas em 375px + 768px | [ ] |
| 8 | API tests: webhook handler, entitlements, registration testados | [ ] |
| 9 | Documentação: CONTEXT.md atualizado com estado final | [ ] |
| 10 | Bundle size: tour components < 15KB gzip, total bundle não regrediu > 5% | [ ] |

---

## Riscos & Mitigações

| # | Risco | Impacto | Probabilidade | Mitigação |
|---|-------|---------|---------------|-----------|
| 1 | Stripe webhook em prod requer HTTPS + domain verificado | Alto | Alta | Usar Stripe CLI em dev (`stripe listen --forward-to`), configurar webhook em staging antes de prod |
| 2 | Onboarding unification pode quebrar fluxo existente | Médio | Média | Feature flag `ONBOARDING_V2` — rollout gradual, manter V1 como fallback até V2 estabilizar |
| 3 | Dark mode pode ter muitos edge cases visuais | Médio | Alta | Definir tokens primeiro, auditar página por página sistematicamente. Screenshot tests para catch regression |
| 4 | Tour interativo pode conflitar com modals/drawers existentes | Médio | Média | Z-index layer system: tour overlay = z-[60], modals = z-[50], dropdowns = z-[40]. Pausar tour se modal abre |
| 5 | Bundle size increase com tour engine + SVG illustrations | Baixo | Média | Lazy load tour components, SVGs como components (tree-shakeable), monitor com `next-bundle-analyzer` |
| 6 | Self-registration pode ser explorado por bots/spam | Alto | Alta | Rate limit + CAPTCHA (hCaptcha/Turnstile) no registro, email verification obrigatória para ativar features |
| 7 | Transferência de ownership é operação irreversível | Alto | Baixa | Double confirmation: modal + email token. Audit log com rollback window (72h grace period) |
| 8 | Migration de invite_tokens table em DB com dados existentes | Baixo | Baixa | Migration additive only (novo table), zero downtime |
| 9 | TanStack Query cache invalidation com multi-store switch | Médio | Média | `queryClient.clear()` no store switch (já implementado). Garantir que tour state não conflita |
| 10 | Tempo de sprint apertado para escopo completo | Alto | Média | Priorizar: Épicos 1-2-4 (semana 1-2), Épicos 3-5 (semana 2-3), Épicos 6-7 (semana 3-4), Épico 8 (semana 4) |

---

## Timeline Sugerida

| Semana | Foco | Épicos |
|--------|------|--------|
| **Semana 1** | Fundação multi-tenant + registro | Épico 1 (1.1-1.3) + Épico 2 (2.1-2.2) |
| **Semana 2** | Billing + onboarding unificado | Épico 1 (1.4-1.6) + Épico 3 + Épico 4 |
| **Semana 3** | Tour interativo + visual polish | Épico 5 + Épico 6 |
| **Semana 4** | Dark mode + responsividade + QA/E2E | Épico 7 + Épico 8 |

---

*Sprint criada em 2026-06-07. Escopo baseado em análise completa do codebase atual.*
