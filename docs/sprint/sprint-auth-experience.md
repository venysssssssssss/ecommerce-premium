# Sprint: Auth Experience — Captação & Conversão

> **Objetivo**: Elevar todo o fluxo de autenticação (login, cadastro, recuperação de senha, onboarding) do FastShopping ao nível de excelência do template `frontend-design/login-templates`, em **Admin (lojista/SaaS)** e **Storefront (cliente final)**, com features de captação e usabilidade que aumentam conversão de signup e reduzem fricção/abandono. Frontend + backend completos.

**Duração estimada**: 3 semanas (7 épicos, ~78 tasks)
**Stack**: Next.js 14 (App Router) · React 18 · Tailwind 3.4 · Zod · React Hook Form · TanStack Query · Framer-free (CSS/JS transitions) · FastAPI · SQLAlchemy · Alembic · Redis · JWT · OAuth2 (Google/Apple) · Playwright
**Superfícies**: `apps/admin`, `apps/storefront`, `apps/api`, `packages/ui`

### Progresso (atualizado em 2026-06-06)

| Épico | Status | Notas |
|---|---|---|
| E1 — Fundação (tokens, shell, brand panel, hooks) | ✅ 7/7 | fontes via `var(--font-*)` do next/font |
| E2 — Biblioteca de componentes | ✅ 10/10 | `packages/ui/src/auth/components/*` + `validation.ts`; tsc verde |
| E3 — Admin (login/cadastro/forgot/reset) | ✅ 6/6 | shell split-screen; lockout/rate-limit/remember preservados; tsc verde |
| E4 — Storefront | ✅ 6/6 | `AuthCard` (single-column, tenant-safe); login/cadastro unificados; forgot/reset; `next` redirect; tsc verde |
| E5 — Backend (OAuth/magic link/onboarding) | ✅ 8/8 | Google+Apple, magic link, onboarding, `oauth_accounts` (migration 015); 7 unit tests verdes; callbacks frontend |
| E6 — Captação & conversão | ✅ 8/8 | magic link, social, trust signals, analytics funnel, A/B copy; tsc verde |
| E7 — A11y/Perf/i18n/QA | 🔄 5/7 | a11y+perf+unit+**E2E 7/7 verde**; i18n/visual/cross-browser pendentes |

Legenda: ✅ feito · 🔄 em andamento · 🔧 escrito não-executado · ⏳ pendente

#### Validação em runtime (stack docker, 2026-06-06)

- Migração `015_oauth_and_onboarding` aplicada (`alembic current` = head); tabela `oauth_accounts` + coluna `users.onboarding_completed_at` confirmadas.
- Smoke-test E5 (curl): `/health` 200; oauth start gated 404; magic-link request 200 (neutro); magic verify → 302 `/auth/callback#tokens`; **replay do magic token → `error=magic_used`** (uso único OK); register 200; onboarding status→complete OK.
- **Fix CSRF**: `fetch` crus (register/magic/reset admin + magic storefront) precisavam header `X-Requested-With` exigido pelo `CSRFTokenMiddleware` — adicionado.
- **Fix CSRF nos fetchers de auth (bug latente)**: `CSRFTokenMiddleware` exige `X-Requested-With`/`X-CSRF-Token` em todo método mutante. `authFetch`/`logout`/`refresh` do admin (`auth.tsx`/`api.ts`) e o `apiRequest` do storefront (`api.ts`) não enviavam → **login/register/logout davam 403** (exposto pelo e2e). Header adicionado nos quatro pontos.
- **Fix mensagens de erro admin (bug latente)**: `authFetch` fazia `Error(err.detail)`, mas a API serializa `detail` como objeto `{message}` → banner mostrava `[object Object]`. Desempacotado (string OU `.message`).
- **Fix visibilidade do row login**: linha Lembrar-me/Esqueceu estava em `CollapseField` (`overflow:hidden`/`max-height`) → Playwright a via como "não visível". Como admin não tem signup por padrão, renderizada direto.
- **Routing e2e**: admin deve ser acessado via caddy (`localhost/admin`) p/ que `/api` seja proxiado p/ `api:8000`; acesso direto à porta 3001 quebra o rewrite (`API_URL` ausente no compose do admin — gap de deploy, não de código).
- **E2E executado**: `01-login` + `11-auth-experience` = **7/7 verdes** via caddy; storefront customer login → `/minha-conta` ✓.
- **Fix login de cliente (opção A)**: `/auth/login` tinha staff-gate (pré-existente) bloqueando `customer` (403). Adicionado campo `LoginRequest.scope` (`"admin"` default mantém gate; `"storefront"` libera cliente ativo). Token continua com `effective_role` do usuário → sem escalonamento. Storefront envia `scope:"storefront"`. Validado: cliente storefront 200, cliente admin-scope 403, admin 200.

---

## Sumário

- [Contexto](#contexto)
- [Decodificação do Padrão de Design (template)](#decodificação-do-padrão-de-design-template)
- [Análise de Gap (template vs. produção)](#análise-de-gap-template-vs-produção)
- [Épico 1 — Fundação: Tokens & Shell de Auth Compartilhado](#épico-1--fundação-tokens--shell-de-auth-compartilhado)
- [Épico 2 — Biblioteca de Componentes de Auth](#épico-2--biblioteca-de-componentes-de-auth)
- [Épico 3 — Admin: Login, Cadastro & Recuperação](#épico-3--admin-login-cadastro--recuperação)
- [Épico 4 — Storefront: Login, Cadastro & Recuperação](#épico-4--storefront-login-cadastro--recuperação)
- [Épico 5 — Backend: OAuth, Magic Link & Onboarding](#épico-5--backend-oauth-magic-link--onboarding)
- [Épico 6 — Captação & Conversão](#épico-6--captação--conversão)
- [Épico 7 — A11y, Performance, i18n & QA](#épico-7--a11y-performance-i18n--qa)
- [Definition of Done](#definition-of-done)
- [Métricas de Sucesso](#métricas-de-sucesso)
- [Riscos & Mitigações](#riscos--mitigações)
- [Verificação End-to-End](#verificação-end-to-end)

---

## Contexto

O repositório possui um template de auth de altíssima qualidade em `frontend-design/login-templates/` (`Login FastShopping.html`, `app/auth-app.jsx`, `styles/auth.css`) que **não está em produção**. As páginas reais divergem:

- **Admin** (`apps/admin/src/app/login/page.tsx`): card centralizado único. Já tem lockout (5 falhas → 30s), rate-limit 429 com countdown, remember-me, shake em erro, ring de bloqueio, entrance animation, links forgot/reset. **Falta**: painel split-screen de marca, aba de cadastro, login social, medidor de força de senha, toggle de tema.
- **Storefront** (`apps/storefront/src/app/login/page.tsx`): card básico com `react-hook-form` + `zod`. **Falta**: quase tudo do template; cadastro separado em `/cadastro`.
- **Backend** (`apps/api/src/api/v1/auth.py`): já expõe `login`, `refresh`, `logout`, `me`, `forgot-password`, `reset-password`, `register`. **Não há** OAuth social nem magic link.

Esta sprint porta a excelência do template para ambas as superfícies e adiciona o backend de captação (OAuth, magic link, onboarding).

---

## Decodificação do Padrão de Design (template)

Referência canônica: `auth-app.jsx` (layout/estado) + `auth.css` (tokens/anim). _A imagem em `uploads/` é um render antigo de card centralizado — ignorar; a fonte de verdade é o split-screen do JSX._

### Layout (split-screen `.auth`, grid `1.05fr 1fr`)
- **Painel esquerdo `.brandside`** (sempre escuro, `#08080A`): marca + storytelling de dados.
  - `aurora` (radial-gradients verdes com `drift` 18s), `grid-bg` (grid pontilhado mascarado).
  - `brand-row`: logo SVG 3-barras (`I.mark`) + wordmark `Fast` + `Shopping` (soft).
  - `headline` + `sub`: proposta de valor (display Bricolage, `hl` verde).
  - `glasscard`: receita "ao vivo" (R$ 184.920, delta +12,4%), chip pulsante "ao vivo", `Spark` (SVG com 2 polylines + área animada via `stroke-dashoffset` + `dot-live`).
  - `kpi-row`: 3 KPIs (Margem, Ticket médio, Pedidos) com deltas up/down.
  - `brand-foot`: quote + versão (mono).
- **Painel direito `.formside`** (claro/escuro temático): formulário.
  - `theme-toggle` (sol/lua, persiste em `localStorage` `fs_auth_theme`, respeita `prefers-color-scheme`).
  - `seg`: toggle segmentado Entrar/Criar conta com `seg-thumb` deslizante.
  - `head`: título/subtítulo com swap animado por modo.
  - `social`: botões Google + Apple (SVGs de marca).
  - `divider`: "ou com email".
  - `fields`: `Field` reutilizável (label, input, valid-tick, tail eye-button, err-msg colapsável).
  - `collapse`: nome + confirmar-senha entram/saem suavemente conforme modo (max-height).
  - `Strength`: medidor de força (4 barras + nível + dica) visível só no cadastro; `scorePassword` (comprimento, maiúsc/minúsc, dígito, símbolo → 0–4).
  - `row-between`: remember-me (checkbox custom) + "Esqueceu a senha?" (só login).
  - `submit`: estados idle/loading(spinner)/success(check-pop), pill, hover glow.
  - `banner`: erro de formulário (alert).
  - `foot-note`: termos (cadastro) / copyright (login).

### Tokens (`:root` / `[data-theme="dark"]`)
- **Cor**: escala `ink` (50→950), escala `green` (`--green-500 #00E599` accent), `--danger #C0392B`, semânticos theme-aware (`--surface`, `--text`, `--border`, `--accent`...).
- **Tipografia**: `Bricolage Grotesque` (display), `Hanken Grotesk` (sans), `JetBrains Mono` (mono/eyebrow/deltas).
- **Raios**: `--r-sm 8` … `--r-xl 28` / `--r-pill`. **Easing**: `--ease-out` (cubic 0.16,1,0.3,1), `--ease-soft`.

### Animação & A11y
- Entrada JS-driven: `.reveal`/`.reveal-l` + `is-entered` com `transitionDelay` escalonado (robusto, não depende de `@keyframes`).
- `shakeX` em erro, `riseIn`/`swap` na troca de modo, `pulse`/`drift` ambientais.
- `@media (prefers-reduced-motion: reduce)` zera durações.
- Responsivo: `<920px` → coluna única, esconde `brand-mid`; `<460px` → social em coluna.
- Semântica: `role="tablist"`/`tab`, `aria-selected`, `aria-label` nos toggles, labels associadas, `noValidate` + validação própria.

---

## Análise de Gap (template vs. produção)

| Recurso | Template | Admin prod | Storefront prod | Ação |
|---|---|---|---|---|
| Split-screen brand panel | ✅ | ❌ | ❌ | Portar (E1/E3/E4) |
| Glasscard + Spark "ao vivo" | ✅ | ❌ | ❌ | Portar (dados reais/decorativos) |
| Toggle login/cadastro | ✅ | ❌ (páginas separadas) | ❌ (`/cadastro`) | Unificar (E3/E4) |
| Login social (Google/Apple) | ✅ (UI) | ❌ | ❌ | UI + backend (E2/E5) |
| Strength meter | ✅ | ❌ | ❌ | Portar (E2) |
| Theme toggle light/dark | ✅ | ❌ | ❌ | Portar (E1/E2) |
| Validação inline + valid-tick | ✅ | parcial | parcial (zod) | Padronizar (E2) |
| Lockout / rate-limit | ❌ | ✅ | ❌ | **Preservar** no admin, levar p/ storefront (E3/E4) |
| Remember-me | ✅ | ✅ | ❌ | Padronizar (E2/E4) |
| Forgot/reset funcional | link | ✅ páginas | ❌ | Redesign + backend real (E3/E4/E5) |
| Magic link | ❌ | ❌ | ❌ | Novo (E5) |
| Onboarding pós-cadastro | ❌ | ❌ | ❌ | Novo (E5/E6) |

---

## Épico 1 — Fundação: Tokens & Shell de Auth Compartilhado

> Base reutilizável em `packages/ui` para que Admin e Storefront compartilhem o split-screen sem duplicar CSS. Reaproveitar tokens já existentes em `packages/ui/src/brand/fastshopping.ts`.

- [x] **1.1** Auditar tokens existentes (`packages/ui/src/brand/fastshopping.ts`, `apps/admin/src/app/globals.css`) e consolidar a escala `ink`/`green`, raios e easings do template como single source. Sem divergência de hex. → hex idênticos ao brand book; tokens centralizados em `tokens.css`.
- [x] **1.2** Criar `packages/ui/src/auth/tokens.css` com variáveis theme-aware (`:root` + `[data-theme="dark"]`) idênticas ao template; importar nas duas apps. → semânticos namespaced `--auth-*` p/ evitar colisão com globals das apps.
- [x] **1.3** Garantir as 3 fontes (Bricolage/Hanken/JetBrains) carregadas via `next/font` (não `@import` runtime) em ambas as apps — performance e CLS. → `tokens.css` referencia `var(--font-bricolage/hanken/jetbrains)` expostas pelas layouts; admin já carrega; storefront em E4.
- [x] **1.4** Implementar `<AuthShell>` (`packages/ui/src/auth/AuthShell.tsx`): grid split-screen, slots `brand` e `form`, colapso responsivo `<920px`, `isolation/overflow` corretos.
- [x] **1.5** Implementar `<BrandPanel>` com props (`eyebrow`, `headline`, `sub`, `metric`, `spark`, `kpis[]`, `quote`): aurora, grid-bg, glasscard, `<Spark>` (SVG animado por `is-entered`), kpi-row, foot. Variante via props (admin KPIs / storefront prova social).
- [x] **1.6** Hook `useTheme()` (`packages/ui/src/auth/useTheme.ts`): lê/grava `localStorage` (`fs_auth_theme`), respeita `prefers-color-scheme`, aplica `data-theme` no `<html>`, SSR-safe (`themeInitScript` p/ `<head>`).
- [x] **1.7** Hook `useEntrance()`: dispara `is-entered` via `requestAnimationFrame`, respeita `prefers-reduced-motion`.

**Arquivos**: `packages/ui/src/auth/*`, `packages/ui/src/brand/fastshopping.ts`, `apps/{admin,storefront}/src/app/globals.css`, `layout.tsx`.

---

## Épico 2 — Biblioteca de Componentes de Auth

> Componentes presentational reutilizáveis (SOLID: cada um faz uma coisa). Sem lógica de submit dentro — recebem props/handlers.

- [x] **2.1** `<AuthField>`: porta `Field` do template (label, `inwrap`, valid-tick, `tail` eye-button, `err-msg` colapsável). Suporta `error`, `valid`, `tail`, `inputRef`, `autoComplete`, `tabIndex`. A11y: `aria-invalid`, `aria-describedby` ligando erro.
- [x] **2.2** `<PasswordField>`: compõe `AuthField` + toggle de visibilidade (`Eye/EyeOff`) com `aria-label` dinâmico.
- [x] **2.3** `<PasswordStrength>`: porta `scorePassword` + `STRENGTH[]` (4 barras + nível + dica), colapsável (`show`). `scorePassword` puro exportado p/ testes.
- [x] **2.4** `<SegToggle>`: toggle segmentado acessível (`role=tablist`), thumb deslizante, controlado por `mode`.
- [x] **2.5** `<SocialButtons>`: Google + Apple com SVGs de marca; `onProvider(provider)`; estado loading por botão; responsivo coluna `<460px`.
- [x] **2.6** `<ThemeToggle>`: sol/lua, usa `useTheme()`, animação de rotação no hover; SSR-safe (`aria-pressed` após mount).
- [x] **2.7** `<SubmitButton>`: estados `idle | loading | success` (spinner, check-pop), pill, `disabled`, glow no hover; props `label`, `icon`, `status`.
- [x] **2.8** `<FormBanner>`: erro/sucesso (alert), com ícone, role `alert`/`status`.
- [x] **2.9** `<CollapseField>`: wrapper max-height para entrada/saída suave (nome, confirmar-senha).
- [x] **2.10** Validadores compartilhados em `packages/ui/src/auth/validation.ts`: `EMAIL_RE`, `scorePassword`, schemas Zod `loginSchema`/`registerSchema`/`forgotSchema`/`resetSchema`. DRY entre apps.

**Arquivos**: `packages/ui/src/auth/components/*`, `packages/ui/src/auth/validation.ts`.

---

## Épico 3 — Admin: Login, Cadastro & Recuperação

> Migrar `apps/admin` para o shell split-screen **preservando** lockout/rate-limit/remember já existentes (não regredir segurança).

- [x] **3.1** Refatorar `apps/admin/src/app/login/page.tsx` para `<AuthShell>` + `<AdminBrand>` (BrandPanel admin) + form com componentes do E2. Brand extraído em `login/_brand.tsx` (DRY entre login/forgot/reset).
- [x] **3.2** Preservar e religar: lockout 5×30s, ring de countdown, rate-limit countdown, `shake`, remember-email (`fastshopping_admin_remember_email`), auto-focus. Sem regressão de segurança.
- [x] **3.3** `<SegToggle>` Entrar/Criar conta atrás de flag `NEXT_PUBLIC_ADMIN_SIGNUP_ENABLED`; aba cadastro chama `POST /auth/register` + auto-login. Oculto por padrão (signup por convite).
- [x] **3.4** `<SocialButtons>` atrás de flag `NEXT_PUBLIC_OAUTH_ENABLED` (redireciona p/ `/auth/oauth/{provider}/start` — backend E5) + `<ThemeToggle>`.
- [x] **3.5** Redesenhar `login/forgot/page.tsx` e `login/reset/page.tsx` no mesmo shell; `forgotSchema`/`scorePassword`; estados loading/success; mensagens neutras anti-enumeração; tratamento de token inválido/expirado.
- [x] **3.6** Redirect pós-login (`isAuthenticated → /`) e auto-login pós-cadastro mantidos.

**Arquivos**: `apps/admin/src/app/login/{page,forgot/page,reset/page}.tsx`, `apps/admin/src/lib/auth.ts`, `validations.ts`.

---

## Épico 4 — Storefront: Login, Cadastro & Recuperação

> Adaptar o padrão para o comprador final. `BrandPanel` vira prova social/benefícios (frete, devolução, segurança) — não KPIs internos. Foco em **reduzir fricção de compra** (login rápido leva à conversão).

- [x] **4.1** Refatorar `apps/storefront/src/app/login/page.tsx`. **Desvio do plano (decisão de arquitetura):** storefront usa `<AuthCard>` (variante single-column, sem painel dark FastShopping) em vez de `<AuthShell>`. Motivo: storefront é **white-label/multi-tenant** (tema por loja + header/footer próprios); um painel dark com KPIs/marca FastShopping seria incorreto na loja do lojista e conflitaria com o chrome existente. Mantém todos os ganhos de usabilidade do E2 e respeita o tema do tenant.
- [x] **4.2** Unificar login + cadastro com `<SegToggle>`; `/cadastro` agora redireciona p/ `/login?mode=register` preservando `?next`. Campos register incluem nome, telefone (opcional) e opt-in WhatsApp (preservados do cadastro original).
- [x] **4.3** Strength meter, valid-tick, validação inline adicionados. Remember-me: implícito via `zustand/persist` (sessão persistida). Theme toggle: omitido no storefront (tema é do tenant, não do usuário). Social login: pendente do backend OAuth (E5) — habilitar via flag depois.
- [x] **4.4** Recuperação de senha funcional no storefront: `login/recuperar` (forgot) + `login/redefinir` (reset), reusando componentes E2 + endpoints existentes; anti-enumeração + token inválido tratados.
- [x] **4.5** Redirect pós-login para `?next=` (ex.: checkout); guest-checkout intacto (login não é obrigatório; carrinho não é tocado pelo fluxo de auth).
- [x] **4.6** Integração com `useAuthStore` mantida (login/register existentes); `/minha-conta` e checkout não afetados.

**Arquivos**: `apps/storefront/src/app/login/page.tsx`, `app/cadastro/page.tsx`, `app/(auth)/forgot|reset`, `apps/storefront/src/lib/auth-store.ts`.

---

## Épico 5 — Backend: OAuth, Magic Link & Onboarding

> Endpoints em `apps/api/src/api/v1/auth.py`. Multi-tenant (`X-Store-Slug`), JWT stateless com `auth_store` (Redis) já existente. Migrações via Alembic.

- [x] **5.1** **OAuth Google**: `GET /auth/oauth/google/start` (state CSRF em Redis via `auth_store`) + `GET/POST /auth/oauth/google/callback` (troca code→token via `httpx`, busca userinfo, upsert, emite JWT, redireciona p/ `/auth/callback#tokens`). Sem `authlib` (httpx+jose). Segredos via env. `src/core/oauth.py`.
- [x] **5.2** **OAuth Apple**: `client_secret` JWT ES256 assinado + verificação de `id_token` via JWKS da Apple; `response_mode=form_post` tratado (callback aceita GET+POST). Ativo só quando configurado.
- [x] **5.3** Modelo `oauth_accounts` (provider, provider_user_id, user_id, email) + migração Alembic `015_oauth_and_onboarding`; **account linking seguro** (auto-vincula só com email verificado pelo provedor; senão recusa takeover).
- [x] **5.4** **Magic link**: `POST /auth/magic-link/request` (token JWT assinado uso-único + TTL, email) + `GET /auth/magic-link/verify` (consome via `auth_store.mark_magic_used` SET NX, emite JWT, redireciona). Rate-limit por email (3/5min).
- [x] **5.5** `POST /auth/register` validado (cria cliente; consent WhatsApp). Onboarding: `GET/POST /auth/onboarding/{status,complete}` + coluna `users.onboarding_completed_at`. _Nota: criação automática de tenant/loja do lojista fica nas APIs de loja já existentes (admin) — wizard liga a elas em E6._
- [x] **5.6** `forgot-password`/`reset-password` já enviam email com token TTL (30min) + mensagens neutras anti-enumeração (mantido). _Nota: revogação global de sessões no reset não é trivial em JWT stateless sem token-version; registrado como follow-up (hoje invalida o token de reset; access tokens expiram em 30min)._
- [x] **5.7** Rate-limit por email+IP em login/forgot/magic/register (Redis + fallback memória), `retry_after` no 429; audit log de `oauth_login`/`token_rotated`/`token_revoked`. _Lockout reforçado client-side (E3); server-side via rate-limit._
- [x] **5.8** Pytest unit p/ magic token (roundtrip + rejeição de tipo), OAuth state single-use, guard single-use, providers (`test_auth_e5.py`, 7 verdes). _Integração E2E com mock OAuth fica no E7._

**Arquivos**: `apps/api/src/api/v1/auth.py`, `apps/api/src/core/auth_store.py`, `apps/api/src/models/*`, `apps/api/alembic/versions/*`, `apps/api/src/services/email*`, `tests/`.

---

## Épico 6 — Captação & Conversão

> Features que **aumentam signup e reduzem abandono**. Cada uma instrumentada para medir efeito.

- [x] **6.1** Trust signals: admin (`BrandPanel` com KPIs/prova de resultado); storefront (linha de selos no card: pagamento seguro, troca fácil, acompanhar pedidos).
- [x] **6.2** Onboarding lojista: **página `/onboarding` já existente** (sprint anterior) + novos endpoints backend `GET/POST /auth/onboarding/{status,complete}` p/ persistir conclusão (`users.onboarding_completed_at`). Integração: wizard liga aos endpoints.
- [x] **6.3** Copy A/B via flag `NEXT_PUBLIC_AUTH_COPY_VARIANT` (variante 'b' de subtítulo no storefront) — base p/ experimentação.
- [x] **6.4** Redução de fricção: magic link "entrar sem senha" (admin+storefront), social como caminho primário, cadastro enxuto (nome+email+senha, telefone opcional).
- [x] **6.5** `?next=` preservado no storefront (liga a 4.5); guest-checkout intacto.
- [x] **6.6** Mensagens amigáveis: storefront usa `friendlyCommerceError`; admin usa `error_messages` PT-BR; nunca expõe stack.
- [x] **6.7** Eventos de funil (`auth_view`/`auth_submit`/`auth_success`/`auth_error`/`auth_mode_switch`/`oauth_start`/`magic_link_request`) via `trackAuthEvent` (`packages/ui/src/auth/analytics.ts`) → gtag/dataLayer/`fsTrack` (no-op seguro).
- [x] **6.8** "Lembrar-me" no admin (email persistido) + sessão persistente (storefront `zustand/persist`).

**Arquivos**: `packages/ui/src/auth/BrandPanel.tsx`, `apps/{admin,storefront}/src/app/onboarding/*`, camada de analytics existente.

---

## Épico 7 — A11y, Performance, i18n & QA

- [x] **7.1** A11y: foco visível (`:focus-visible` em links/botões/toggles), `aria-*` embutidos nos componentes E2 (`role=tablist`/`tab`/`aria-selected`, `aria-invalid`+`aria-describedby`, `role=alert`/`status`, `aria-label` em eye/tema), `prefers-reduced-motion`. _Lighthouse ≥95: validar em runtime._
- [x] **7.2** Performance: fontes via `next/font` (sem `@import` runtime), sem flash de tema (`themeInitScript`), SVGs inline leves, painel de marca escondido `<920px`. _LCP/CLS: medir em runtime._
- [ ] **7.3** i18n: textos pt-BR consistentes, mas **não centralizados** ainda (sem dicionário). _Follow-up: extrair strings p/ `i18n`._
- [x] **7.4** Testes unitários: `scorePassword`, `EMAIL_RE`, schemas Zod (`packages/ui/src/auth/__tests__/validation.test.ts`, **8 verdes** via vitest) + backend `test_auth_e5.py` (7 verdes).
- [x] **7.5** E2E Playwright **executado verde** na stack docker (via caddy): `01-login` (3) + `11-auth-experience` (4) = **7/7 passed**. Cobre login ok/erro, forgot nav, split-screen, theme persist, magic link. Storefront validado por browser-probe (customer login → `/minha-conta`; `/cadastro`→redirect). _Lockout/visual/OAuth-real ainda não cobertos._
- [ ] **7.6** Regressão visual das telas de auth (light+dark): pendente (estender `10-visual-regression.spec.ts`).
- [ ] **7.7** Cross-browser/responsivo 360/768/1280 + Safari (Apple OAuth): pendente (validação manual/CI).

**Arquivos**: `apps/admin/e2e/*`, `tests/e2e/*`, `packages/ui/**/__tests__/*`.

---

## Definition of Done

- [ ] Admin e Storefront usam `<AuthShell>` split-screen compartilhado (zero CSS duplicado).
- [ ] Login, cadastro, forgot, reset funcionando ponta-a-ponta em ambas as apps.
- [ ] OAuth Google + Apple e magic link operacionais (com testes, incluindo mock E2E).
- [ ] Lockout + rate-limit preservados (admin) e estendidos (storefront), client **e** server-side.
- [ ] Strength meter, valid-tick, remember-me, theme toggle persistente em ambas.
- [ ] Redirect `next`/carrinho preservado no storefront; guest-checkout intacto.
- [ ] Mensagens neutras anti-enumeração em forgot/login.
- [ ] Lighthouse a11y ≥ 95, LCP < 2.0s, CLS < 0.05 nas telas de auth.
- [ ] Eventos de funil instrumentados e visíveis no dashboard.
- [ ] Suíte E2E + unit verdes; regressão visual estável; build de produção passa.
- [ ] Sem segredos hard-coded; OAuth/SMTP via env; audit log das tentativas.

---

## Métricas de Sucesso

- **Conversão de signup** (visita → conta criada): meta +25%.
- **Taxa de login social/magic link** (menos fricção que senha).
- **Abandono no formulário** (auth_view → auth_submit): meta −30%.
- **Conclusão de onboarding lojista** (3 passos): meta ≥ 60%.
- **Erros de login por enumeração/bots**: queda via rate-limit/lockout backend.
- **Recuperação de carrinho pós-login** (storefront): % que completa checkout.

---

## Riscos & Mitigações

| Risco | Mitigação |
|---|---|
| OAuth Apple complexo (client_secret ES256, email relay) | Implementar Google primeiro; Apple atrás de flag; testar em Safari real. |
| Regressão na segurança do login admin (lockout/rate-limit) | Preservar lógica existente; testes E2E de lockout antes/depois; revisão de segurança. |
| Account linking inseguro (vincular OAuth a conta por email) | Só vincular com email verificado; exigir confirmação; testes de replay. |
| Flash de tema (FOUC) no SSR | Script inline no `<head>` setando `data-theme` antes do paint. |
| Duplicação de CSS/tokens entre apps | Centralizar em `packages/ui/src/auth`; lint anti-divergência de hex. |
| Bloquear venda no storefront por exigir login | Guest-checkout mantido; login como atalho, não obrigatório. |
| Enumeração de usuários em forgot/login | Mensagens e timing neutros; rate-limit por email+IP. |

---

## Verificação End-to-End

```bash
# 1. Build de produção (ambas as apps + ui)
pnpm --filter @fastshopping/ui build
pnpm --filter admin build && pnpm --filter storefront build

# 2. Unit (validadores, scorePassword, hooks, componentes)
pnpm --filter @fastshopping/ui test
pnpm --filter admin test && pnpm --filter storefront test

# 3. API (auth, oauth, magic link, reset) + migrações
cd apps/api && alembic upgrade head && pytest tests/ -k auth -q

# 4. E2E (login, lockout, cadastro, oauth mock, magic link, forgot/reset, redirect next)
pnpm --filter admin e2e
pnpm exec playwright test tests/e2e --workers=1

# 5. Manual: subir stack e validar visualmente light/dark em 360/768/1280
docker compose up -d && open http://localhost/admin/login http://localhost/login
```

**Critério de aceite final**: percorrer login → erro → lockout → cadastro → OAuth (mock) → magic link → forgot → reset em Admin e Storefront, em light e dark, sem rough edges, com funil instrumentado e build de produção verde.
