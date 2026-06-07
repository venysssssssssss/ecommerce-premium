# Sprint — Redesign Admin FastShopping

> **Objetivo**: Redesign completo do admin panel, migrando do sistema visual
> atual (dark-mode, gold accent, system-ui) para a identidade oficial
> FastShopping definida no Brand Book v1.0 (`frontend-design/FastShopping Brand.html`).
>
> O resultado final deve ser um admin que parece **nativo** do brand book —
> light-mode, monocromático (branco + Ink), acento Signal Green usado com
> parcimônia, tipografia Bricolage Grotesque + Hanken Grotesk + JetBrains Mono,
> componentes com cantos generosos e sombras sutis.

---

## Referência de Design

| Aspecto | Brand Book (alvo) | Admin atual (legado) |
|---------|-------------------|---------------------|
| **Modo** | Light (bg: `#FFFFFF`) | Dark (`#121212`) |
| **Accent** | Signal Green `#00E599` | Gold `#C9A84C` |
| **Text** | Ink 950 `#0A0A0B` | `#F5F5F5` |
| **Text soft** | Ink 500 `#6E6E78` | `#A0A0A0` |
| **Border** | Ink 200 `#E5E5EA` | `#2E2E2E` |
| **Surface** | White `#FFFFFF` | `#1A1A1A` |
| **Bg tint** | Ink 50 `#F8F8FA` | `#242424` |
| **Font display** | Bricolage Grotesque 700/800 | system-ui |
| **Font body** | Hanken Grotesk 400-700 | system-ui |
| **Font mono** | JetBrains Mono 400-600 | system-ui |
| **Radius** | 8/12/18/28/pill | 8/12px |
| **Shadows** | 3-tier (sm/md/lg), restrained | none |
| **Buttons** | Pill (`border-radius: 999px`) | 12px rounded |
| **Logo** | 3-bar mark + "Fast**Shopping**" | ⚡ emoji |

---

## Workstream F — Design System Foundation

> Criar o design system token layer como base para todos os componentes.

### F1 · Tokens CSS: nova paleta + tipografia

Substituir integralmente `apps/admin/src/app/globals.css`:

```
:root {
  --white:    #FFFFFF;
  --ink-50:   #F8F8FA;
  --ink-100:  #F1F1F4;
  --ink-200:  #E5E5EA;
  --ink-300:  #C9C9D1;
  --ink-400:  #9A9AA4;
  --ink-500:  #6E6E78;
  --ink-600:  #4B4B53;
  --ink-700:  #2F2F35;
  --ink-900:  #161619;
  --ink-950:  #0A0A0B;

  --green-50:  #E4FBF1;
  --green-100: #C2F6DF;
  --green-200: #8DEEC2;
  --green-300: #4CE5A0;
  --green-500: #00E599;
  --green-600: #00B87C;
  --green-700: #00875C;
  --green-900: #06402C;

  --bg:            var(--white);
  --bg-tint:       var(--ink-50);
  --surface:       var(--white);
  --text:          var(--ink-950);
  --text-soft:     var(--ink-500);
  --text-faint:    var(--ink-400);
  --border:        var(--ink-200);
  --border-strong: var(--ink-300);
  --accent:        var(--green-500);
  --accent-press:  var(--green-600);
  --accent-text:   var(--green-700);

  --font-display: 'Bricolage Grotesque', system-ui, sans-serif;
  --font-sans:    'Hanken Grotesk', system-ui, sans-serif;
  --font-mono:    'JetBrains Mono', ui-monospace, monospace;

  --r-sm: 8px;
  --r-md: 12px;
  --r-lg: 18px;
  --r-xl: 28px;
  --r-pill: 999px;

  --shadow-sm: 0 1px 2px rgba(10,10,11,.05);
  --shadow-md: 0 4px 16px rgba(10,10,11,.06);
  --shadow-lg: 0 24px 60px rgba(10,10,11,.10);
}
```

- Google Fonts import: Bricolage Grotesque (500–800), Hanken Grotesk (400–700), JetBrains Mono (400–600)
- body: `font-family: var(--font-sans); background: var(--bg); color: var(--text);`
- Remove all dark-mode hardcoded colors

### F2 · Tailwind config: map tokens to utility classes

Update `tailwind.config.ts` to extend theme with the brand tokens:
- `colors.ink`, `colors.green`, `colors.accent`, `colors.surface`
- `fontFamily.display`, `fontFamily.sans`, `fontFamily.mono`
- `borderRadius` mapping to `--r-*` vars
- `boxShadow` mapping to `--shadow-*` vars

### F3 · Core component classes

Rewrite the CSS classes used across every page:
- `.card-admin` → light surface, `var(--border)`, `var(--r-lg)`, `var(--shadow-sm)`
- `.input-admin` → white bg, `var(--border-strong)`, focus ring green glow
- `.btn-gold` → replace with `.btn-primary` (Signal Green bg, Ink 950 text, pill shape)
- `.btn-outline` → `.btn-ghost` (transparent, `var(--border-strong)`, hover: ink-950)
- `.btn-admin` → `.btn-dark` (Ink 950 bg, white text)
- Add `.eyebrow` class (mono, uppercase, letter-spacing 0.18em, text-soft)
- Add `.badge` variants: `.badge-accent`, `.badge-dark`

### F4 · Logo SVG component

Create `apps/admin/src/components/brand/Logo.tsx`:
- Inline SVG of the 3-bar ascending mark (skewX -13°, rx 7)
- Wordmark: "Fast**Shopping**" in Bricolage Grotesque 800
- Size variants: `sm` (16px), `md` (26px), `lg` (46px)
- Replace all `⚡` emoji / `FastShoppingBrand.logoIcon` usage

---

## Workstream G — Shell & Navigation

> Reestruturar o layout principal (sidebar, topbar, content area).

### G1 · Sidebar redesign

Rewrite `apps/admin/src/components/layout/Sidebar.tsx`:
- White background, `var(--border)` right border
- Logo lockup at top (F4 component)
- Nav links: `var(--font-sans)` 14.5px 500, `var(--text-soft)`
- Active state: white bg + `var(--shadow-sm)` + `var(--text)` + accent icon
- Hover: `var(--bg-tint)` + `var(--text)`
- Section titles in `.eyebrow` style (mono, 10.5px, uppercase)
- Sidebar width: 248px (brand spec)

### G2 · Topbar / header bar

Create sticky top bar inside main content area:
- White bg, border-bottom `var(--border)`
- Left: page title (Bricolage 700, 22px)
- Right: store switcher badge, user avatar circle (Ink 950 bg, white initials)
- Mobile hamburger preserved

### G3 · Layout wrapper

Update `apps/admin/src/app/layout.tsx`:
- Import Google Fonts (Bricolage + Hanken + JetBrains)
- Set `<body>` bg to white, text to ink-950
- Update favicon / OG image to new brand mark
- Add skip-link for a11y

### G4 · Mobile responsive adaptation

Update mobile breakpoints:
- Sidebar: offscreen drawer with overlay (not display:none)
- Touch targets 44px maintained
- Background stays `var(--white)` on mobile

---

## Workstream H — Page-by-Page Redesign

> Cada página migrada dos tokens dark/gold para light/green, com
> tipografia e componentes do brand book.

### H1 · Login page

`apps/admin/src/app/login/page.tsx`:
- White background, centered card
- Logo lockup (F4) at top
- Inputs with `var(--border-strong)` border, green focus ring
- Primary button: Signal Green, pill shape
- Footer: "Fast**Shopping** © 2026" in text-faint

### H2 · Dashboard

`apps/admin/src/app/page.tsx`:
- KPI cards: metric layout from brand book (`.metric .label`, `.value` in Bricolage 700, `.delta` in mono with up/down colors)
- Chart: accent green for primary series, ink-300 for secondary
- Delta indicators: green-700 for up, `#C0392B` for down
- Clean gridlines in `var(--border)`
- Table redesign: `.data` table from brand book

### H3 · Products pages

- `/produtos`, `/produtos/novo`, `/produtos/[id]`, `/produtos/importar`
- Light cards, green accent buttons, mono for prices/SKUs
- DragDropUploader: white bg, `var(--border)` dashed, green on drag-active
- SEO fields in tinted bg section

### H4 · Orders pages

- `/pedidos`, `/pedidos/novo`, `/pedidos/print`
- OrderDetailModal: white bg, light border, status badges per brand book
- NF-e section: uses accent badge for authorized, ink-400 badge for pending
- Status timeline: accent dot for latest, ink-200 for past
- Print page: clean, light theme already native

### H5 · Customers, Reviews, Categories, Brands

- `/clientes`, `/clientes/[id]`, `/reviews`, `/categorias`, `/marcas`
- Table → brand book `.data` table styling
- Badges: `.badge-accent` for active, `.badge` neutral for inactive
- Client detail: metrics in Bricolage, mono for monetary values

### H6 · Settings pages

- `/configuracoes`, `/configuracoes/aparencia`
- Form inputs: brand book `.field` + `.input` styling
- Template cards: white surface, accent border on active
- Contrast checker: badges per brand book (green-50 bg for pass, #FEE9E9 for fail)
- CustomDesignRequest: accent button, tinted feedback banner

### H7 · Utility pages

- `/cupons`, `/cupons/novo`, `/estoque`, `/promocoes`, `/relatorios`
- `/auditoria`, `/integracoes`, `/mensagens`, `/notificacoes`
- `/usuarios`, `/usuarios/permissoes`, `/onboarding`
- `/carrinhos/abandonados`, `/403`, `/login/forgot`, `/login/reset`
- Apply consistent light theme, accent buttons, mono for data

---

## Workstream I — Data Visualization

> Dashboard e relatórios com a linguagem visual de dados do brand book.

### I1 · Chart color system

- Primary series: `var(--accent)` (#00E599)
- Secondary series: `var(--ink-300)` (#C9C9D1)
- Area fills: `var(--green-50)` and `var(--ink-100)`
- Gridlines: `var(--border)`
- Axis labels: JetBrains Mono 10px, `var(--text-faint)`
- "O dado é o herói. O verde aponta para ele."

### I2 · KPI card component

Create reusable `MetricCard.tsx`:
- Label: 13px, text-soft, font-weight 500
- Value: Bricolage Grotesque 700, 34px, -0.03em tracking
- Delta: JetBrains Mono 12px, green-700 up / #C0392B down
- Optional sparkline: accent stroke, no fill

### I3 · Table component

Create reusable `DataTable.tsx`:
- Header: mono 11px, uppercase, letter-spacing .08em, text-faint, border-bottom
- Cells: 14px, padding 13px 14px
- Numeric cells: mono, right-aligned
- Hover: bg-tint row highlight

---

## Workstream J — Brand Identity Integration

> Garantir que todo texto, ícone e comunicação visual segue o brand book.

### J1 · Update `packages/ui/src/brand/fastshopping.ts`

Replace the current brand config with brand book values:
- Colors: ink scale + green scale + semantic tokens
- Fonts: Bricolage, Hanken, JetBrains
- Logo: SVG path data for the 3-bar mark
- Remove all gold/dark-mode references

### J2 · Email template brand update

Update `apps/api/src/api/v1/admin/message_templates.py`:
- `FASTSHOPPING_EMAIL_LAYOUT`: white bg, Ink 950 text, Signal Green for CTA buttons
- Header: 3-bar SVG + "Fast**Shopping**" wordmark
- Footer: text-soft color, mono font for legal text

### J3 · Icon audit

- Ensure all admin icons use stroke-width 1.6, 24px grid
- Replace any filled icons with outline versions
- Icons: `currentColor` inheritance, green only on active/highlight states

### J4 · Tom de voz audit

Review all user-facing strings in the admin:
- Error messages: honest, useful, with next action
- Empty states: action-oriented ("Crie sua primeira campanha")
- Tooltips/labels: concise, number-first
- Apply brand voice: "Direto ao ponto. Como quem respeita o tempo de quem vende."

---

## Workstream K — Quality & Polish

### K1 · Contrast checker pass

Run WCAG AA contrast validation on all token pairs:
- `accent` vs `white` → use `accent-text` (#00875C) for text
- `text` vs `bg` → 19.6:1 ✓
- `text-soft` vs `bg` → ~6.2:1 ✓
- Accent green (#00E599) on white fails AA for text → always use `accent-text` for text

### K2 · Animation & motion

- Transitions: 120ms-150ms ease on background, border, color, transform
- Button press: `translateY(1px)` on `:active`
- Focus rings: `0 0 0 3px rgba(0,229,153,.25)` — green glow
- Respect `prefers-reduced-motion: reduce`

### K3 · Print styles update

- Print: white bg, ink text, border 1px solid #ddd (same as light)
- Hide sidebar, topbar, action buttons

### K4 · Vitest snapshot update

All 281 existing unit tests may need snapshot updates after the redesign.
Run `vitest run --update` after visual QA.

### K5 · E2E visual regression

Add Playwright visual comparison tests for:
- Login page
- Dashboard
- Product list
- Order detail modal
- Settings/aparência

---

## Workstream L — Planos, Trial & Data-Driven (escopo estendido)

> Camada de negócio que torna a FastShopping um SaaS vendável: planos com
> gating, trial operacional de 20 dias, e o diferencial data-driven para o
> vendedor (junção dos pontos fortes de Amazon/Mercado Livre + insights).

**Precificação (BRL/mês):**

| Plano | Preço | Produtos | Lojas | Users | Pedidos/mês | Taxa | Data-driven |
|-------|-------|----------|-------|-------|-------------|------|-------------|
| **Starter** | R$89 | 300 | 1 | 3 | 500 | 2% | Básico (KPIs) |
| **Growth** ★ | R$249 | 3.000 | 3 | 10 | 5.000 | 1% | Cohort, funil, ABC, insights |
| **Scale** | R$599 | ∞ | 10 | ∞ | ∞ | 0.5% | + relatórios avançados, export, API |

**Trial 20 dias** = Growth completo, soft-caps: 50 produtos, 50 pedidos,
1 loja, selo "powered by FastShopping" no checkout, export/PDF travado.
Countdown visível no topbar.

### L1 · Plan seed + modelo de features

- Seed 3 planos (`starter`/`growth`/`scale`) na tabela `Plan` com `features` JSON
- Schema de features: limites + flags (`data_cohort`, `abc_curve`, `export`, `api`, `multi_brand`, `whatsapp`, `coupons`)
- Migration/seed idempotente

### L2 · Trial lifecycle

- Criar `Subscription` status `trialing` com `trial_ends_at = now + 20d` no onboarding
- Soft-caps de trial (50 produtos / 50 pedidos / 1 loja) sobrepõem limites Growth
- Job de expiração (arq): `trialing` → `past_due`/read-only após 20d
- Watermark "powered by FastShopping" no storefront durante trial

### L3 · Feature gating (backend + frontend)

- Dependency `require_feature(flag)` no FastAPI → 402/403 com `upgrade_required`
- Hook `usePlanFeature(flag)` no admin → cadeado + CTA "Assine Growth"
- Enforcement de limites (produtos/pedidos/users/lojas) com mensagem de upgrade

### L4 · Página /assinatura (billing)

- Comparativo 3 colunas dos planos, plano atual destacado
- Barra de uso vs limite por recurso
- CTA upgrade/downgrade, badge de trial + dias restantes
- Copy brand voice ("Direto ao ponto…")

### L5 · Trial countdown no topbar

- Badge no topbar (G2): "X dias de trial" + link /assinatura
- Estado de aviso (≤3 dias) em `--danger`
- Some quando `status === 'active'`

### L6 · Dashboard data-driven (motor de insights)

- KPIs: receita, ticket médio, conversão, recompra (MetricCard, I2)
- **Insights automáticos por regras**: queda de venda de produto, estoque baixo p/ reabastecer, melhor horário, cohort de junho
- Curva ABC de produtos
- Funil + carrinho abandonado
- Sugestão de preço/promoção
- Insights avançados gated em Growth+

---

## Proporção de Uso

> Do brand book: **~70% branco/neutro, ~25% tinta, ~5% acento**.
> O verde nunca preenche grandes áreas em UI — é pontuação, não parágrafo.

| Elemento | Cor |
|----------|-----|
| Background | `var(--white)` / `var(--bg-tint)` |
| Cards | `var(--surface)` (white) |
| Text body | `var(--text)` (Ink 950) |
| Text secondary | `var(--text-soft)` (Ink 500) |
| Borders | `var(--border)` (Ink 200) |
| Primary button bg | `var(--accent)` (Signal Green) |
| Primary button text | `var(--ink-950)` |
| Status active | `var(--accent)` dot + `var(--green-50)` bg |
| Status error | `#C0392B` text + `#FEE9E9` bg |
| Delta up | `var(--green-700)` |
| Delta down | `#C0392B` |
| Monetary values | JetBrains Mono |
| Page titles | Bricolage Grotesque 700 |

---

## Ordem de Execução

| Fase | Workstreams | Dependências |
|------|-------------|-------------|
| **1 — Fundação** | F1, F2, F3, F4 | Nenhuma |
| **2 — Shell** | G1, G2, G3, G4 | F1-F4 |
| **3 — Páginas** | H1–H7 | G1-G4 |
| **4 — Dados** | I1, I2, I3 | F1, F3 |
| **5 — Brand** | J1, J2, J3, J4 | F4, H1-H7 |
| **6 — Polish** | K1–K5 | Todas acima |

---

## Checklist de Progresso

> Legenda: `[x]` feito · `[~]` parcial · `[ ]` pendente
> Última atualização: 2026-06-03 — Fases 6–7 implementadas no worktree

### Fase 1 — Fundação (Workstream F)
- [x] **F1** · Tokens CSS: paleta light + tipografia (`globals.css`)
- [x] **F2** · Tailwind config: map tokens → utilities
- [x] **F3** · Core component classes (`.btn-primary/.btn-ghost/.btn-dark`, `.eyebrow`, `.badge-*`; aliases legados mantidos)
- [x] **F4** · Logo SVG component (3-barras, sm/md/lg, mono/markOnly)

### Fase 2 — Shell (Workstream G)
- [x] **G1** · Sidebar redesign (branca, lockup Logo, active acento, 248px)
- [x] **G2** · Topbar / header bar (`Topbar.tsx`: título por rota, store switcher compacto, avatar, badge trial via `/admin/tenant`)
- [x] **G3** · Layout wrapper (fontes Bricolage+Hanken+JetBrains, body branco, skip-link)
- [x] **G4** · Mobile responsive (drawer offscreen com overlay, bg branco, touch targets 44px)

### Fase 3 — Páginas (Workstream H)
- [x] **H1** · Login page (light bg, Logo lockup, card branco, inputs brand, botão Signal Green, footer 2026)
- [x] **H2** · Dashboard (KPIs, charts, funil, widgets avançados e modal relatório em light/green)
- [x] **H3** · Products pages (`/produtos`, `/produtos/novo`, `/produtos/[id]`, `/produtos/importar` + ImageUploader/Tabs/Pagination/Skeletons)
- [x] **H4** · Orders pages (`/pedidos`, `/pedidos/novo`, `/pedidos/print` + componentes orders em light/green)
- [x] **H5** · Customers, Reviews, Categories, Brands (tabelas, badges, detalhes e ratings em tokens brand)
- [x] **H6** · Settings pages (`/configuracoes`, `/configuracoes/aparencia`, billing/custom design em light/green)
- [x] **H7** · Utility pages (cupons, estoque, promoções, relatórios, auditoria, integrações, mensagens, notificações, usuários, onboarding, 403/404/login flows)

### Fase 4 — Dados (Workstream I)
- [x] **I1** · Chart color system (`apps/admin/src/lib/chartTheme.ts`, Recharts + widgets usam accent/ink tokens)
- [x] **I2** · KPI card component (`apps/admin/src/components/data/MetricCard.tsx`, dashboard usando)
- [x] **I3** · Table component (`apps/admin/src/components/data/DataTable.tsx`, pedidos recentes usando)

### Fase 5 — Brand (Workstream J)
- [x] **J1** · Update `packages/ui/src/brand/fastshopping.ts` (tokens brand book)
- [x] **J2** · Email template brand update (`FASTSHOPPING_EMAIL_LAYOUT` light, SVG 3-barras, fonts e footer mono)
- [x] **J3** · Icon audit (global `.lucide { stroke-width: 1.6 }` + shell/dashboard principais)
- [x] **J4** · Tom de voz audit (templates padrão e principais strings sem tom legado/dark/gold)

### Fase 6 — Polish (Workstream K)
- [x] **K1** · Contrast checker pass (WCAG AA; `src/lib/contrast.ts` + `tests/contrast.test.ts`)
- [x] **K2** · Animation & motion (`focus-visible` verde + `prefers-reduced-motion` global)
- [x] **K3** · Print styles update (`no-print`, shell oculto, cards/tabelas com break-safe)
- [x] **K4** · Vitest snapshot/QA update (`contrast.test.ts`; suíte Vitest rodada sem snapshots pendentes)
- [x] **K5** · E2E visual regression (`e2e/10-visual-regression.spec.ts` para dashboard + assinatura)

### Fase 7 — Planos, Trial & Data-Driven (Workstream L, estendido)
- [x] **L1** · Plan seed + modelo de features (Starter/Growth/Scale via `domain/plans.py` e seed idempotente)
- [x] **L2** · Trial lifecycle (20d Growth trial, soft-caps, `expire_trials.py`, watermark público)
- [x] **L3** · Feature gating (backend `require_feature` + hook `usePlanFeature`)
- [x] **L4** · Página `/assinatura` (billing dedicado, Starter/Growth/Scale, invoices, portal, start-trial)
- [x] **L5** · Trial countdown no topbar (badge aponta para `/assinatura`, dias restantes)
- [x] **L6** · Dashboard data-driven (insights ABC/estoque/pedidos/melhor horário + ações existentes)

---

## Definição de Pronto

- [x] Admin inteiramente light-mode nas rotas/admin componentes cobertos; aliases legados preservados por compatibilidade
- [x] Todas as 3 fontes carregando (Bricolage, Hanken, JetBrains)
- [x] Signal Green como único acento, proporção 70/25/5 respeitada nas Fases 3–5
- [x] Logo 3-barras em sidebar + login + emails; 403/404 usam shell light
- [x] `next build` 0 erros (`npm run build -w @fastshopping/admin`, 2026-06-03)
- [x] Vitest suite admin passando (284 testes; snapshot/QA atualizado)
- [x] Contraste WCAG AA em combinações críticas de token (`contrast.test.ts`)
- [x] Print styles clean em light bg
- [x] E2E visual regression spec criado (baseline gerado quando Playwright rodar com servidor/API)
