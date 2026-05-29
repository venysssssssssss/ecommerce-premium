# 🚀 Sprint Produto Real — Thuram Cell SaaS

> **Objetivo**: Transformar admin + storefront em produto de mercado com valor ímpar.
> **Duração**: 4 semanas (28 dias úteis)
> **Equipe**: Solo dev + AI assistants
> **Stack**: Next.js 14 (admin + storefront), FastAPI (API), PostgreSQL 16, Redis 7

---

## 📊 Resumo Executivo

| Semana | Foco | Entregas |
|--------|------|----------|
| **S1** | Foundation — Admin Real + Design System | Admin sem stubs, design system storefront, theme engine |
| **S2** | Templates + Storefront Premium | 3 templates multi-nicho, storefront pages completas |
| **S3** | Onboarding + Payments + Integrations | Fluxo completo tenant, pagamentos reais, customizador |
| **S4** | Polish + Testing + Go-Live Ready | E2E tests, SEO, performance, observability, deploy |

**Total estimado**: ~131 tasks, ~411 story points

---

## Arquitetura do Produto

```mermaid
graph TB
    subgraph "Admin Panel - Next.js 14"
        A1[Dashboard Analytics]
        A2[Catálogo CRUD]
        A3[Pedidos Kanban]
        A4[Template Selector]
        A5[Customizador Visual]
        A6[Billing e Plans]
        A7[Onboarding Wizard]
    end

    subgraph "API - FastAPI"
        B1[Store Config API]
        B2[Theme Engine API]
        B3[Payment Gateway]
        B4[Notification Service]
        B5[Template Registry]
    end

    subgraph "Storefront - Next.js 14 SSR/SSG"
        C1[Theme Provider]
        C2[Template: Hangar]
        C3[Template: Obra]
        C4[Template: Bossa]
        C5[Shared Components]
    end

    A4 --> B5
    A5 --> B2
    B2 --> C1
    C1 --> C2
    C1 --> C3
    C1 --> C4
    B1 --> C5
```

---

## 🔑 Decisões Arquiteturais

| Decisão | Escolha | Razão |
|---------|---------|-------|
| Theme engine | CSS Custom Properties + JSON schema | Runtime theming, zero rebuild, SSR compatible |
| Template switching | `Store.settings.template_id` + conditional layout | Simple, no dynamic imports, SSR safe |
| Customization | Admin visual editor → API → CSS vars | Real-time preview via iframe |
| Payments | Abstraction layer (strategy pattern) já existe | Stripe + MercadoPago + Pix nativo |
| Onboarding | Self-service templates + form pedido custom | Hybrid: scale + revenue personalizado |
| Multi-niche | Same 3 templates, different presets/config | 1 template = N nichos via tokens |

---

## SEMANA 1 — FOUNDATION (Dias 1-7)

### Objetivo: Admin sem localStorage stubs + Design System Storefront

---

### S1.1 — Admin: Eliminar Stubs (Dias 1-3)

> **Contexto**: Integrations (365 LOC), Notifications (283 LOC), Permissions usam localStorage. Endpoints API já existem mas não estão conectados.

#### S1.1.1 — Integrations Page → Real API
- [ ] **S1.1.1a** — Mapear endpoints existentes `GET/POST /admin/integrations` no backend
  - Verificar: `apps/api/app/api/v1/admin/integrations.py`
  - SP: 2 | AC: Endpoint retorna lista de integrações ativas do tenant
- [ ] **S1.1.1b** — Criar hook `useIntegrations()` com TanStack Query
  - `GET /admin/integrations` → lista
  - `POST /admin/integrations` → ativar/desativar
  - `PATCH /admin/integrations/:id` → update config
  - SP: 3 | AC: Hook com loading/error/success states
- [ ] **S1.1.1c** — Refatorar `IntegrationsPage` — remover localStorage
  - Substituir state local → `useIntegrations()`
  - Manter UI existente, só trocar data layer
  - SP: 3 | AC: Zero localStorage refs, dados persistem após refresh
- [ ] **S1.1.1d** — Cards de integração: MercadoPago, Stripe, SMTP, WhatsApp
  - Status badge (connected/disconnected)
  - Config modal com campos específicos por provider
  - Test connection button
  - SP: 5 | AC: 4 cards funcionais com test connection

#### S1.1.2 — Notifications Page → Real API
- [ ] **S1.1.2a** — Backend: Verificar/completar `GET /admin/notifications`
  - Filtro por type (email/sms/whatsapp), status (read/unread), date range
  - SP: 2 | AC: Endpoint paginado funcional
- [ ] **S1.1.2b** — Criar hook `useNotifications()` + `useMarkRead()`
  - SSE ou polling para real-time (SSE preferido)
  - SP: 3 | AC: Notificações atualizam sem refresh manual
- [ ] **S1.1.2c** — Refatorar NotificationsPage + NotificationBell
  - Bell mostra count unread real
  - Page lista com filtros funcionais
  - SP: 3 | AC: Bell count = DB count, mark as read persiste
- [ ] **S1.1.2d** — Notification templates (email): order confirmation, status update, welcome
  - Backend: template engine (Jinja2 ou similar)
  - Admin: preview de template
  - SP: 5 | AC: 3 templates renderizam com dados reais

#### S1.1.3 — Permissions/Roles → Real API
- [ ] **S1.1.3a** — Backend: Verificar RBAC endpoints (7 roles já definidos)
  - `GET /admin/roles` — lista roles
  - `PATCH /admin/users/:id/role` — assign role
  - `GET /admin/permissions` — permission matrix
  - SP: 2 | AC: Endpoints retornam roles/permissions do tenant
- [ ] **S1.1.3b** — Hook `useRoles()` + `useUpdateRole()`
  - SP: 2 | AC: CRUD roles via API
- [ ] **S1.1.3c** — Refatorar PermissionsPage → real data
  - Matrix visual (role × permission) funcional
  - SP: 3 | AC: Mudança de role reflete imediatamente na sessão do usuário afetado

#### S1.1.4 — Admin Polish Quick Wins
- [ ] **S1.1.4a** — Dashboard: conectar widgets a `GET /admin/dashboard`
  - Revenue, orders count, conversion rate, top products
  - SP: 3 | AC: Números reais, não mock data
- [ ] **S1.1.4b** — Forgot password flow real
  - Backend: implementar `POST /auth/forgot-password` (email real via SMTP)
  - Backend: implementar `POST /auth/reset-password` com token JWT
  - SP: 5 | AC: Fluxo completo: email enviado → link → reset → login
- [ ] **S1.1.4c** — Loading/Error/Empty states audit
  - Verificar todas 25 rotas — skeleton vs spinner consistency
  - Empty states com ilustração + CTA
  - SP: 3 | AC: Zero "undefined" ou blank pages em edge cases

**Subtotal S1.1**: 40 SP | 14 tasks | 3 dias

---

### S1.2 — Storefront Design System (Dias 3-5)

> **Contexto**: Storefront existe mas é básico. HTML mockups (Hangar/Obra/Bossa) são referências visuais high-fidelity. Precisamos de theme engine real.

#### S1.2.1 — Theme Token System
- [ ] **S1.2.1a** — Definir JSON schema para `Store.settings.theme`
  ```json
  {
    "template_id": "hangar|obra|bossa",
    "colors": {
      "primary": "#hex",
      "secondary": "#hex",
      "accent": "#hex",
      "background": "#hex",
      "surface": "#hex",
      "text": "#hex",
      "text-muted": "#hex"
    },
    "typography": {
      "heading_font": "Space Grotesk",
      "body_font": "IBM Plex Mono",
      "scale": "1.25"
    },
    "layout": {
      "border_radius": "0|4|8|12|16",
      "spacing_unit": "4|8",
      "max_width": "1200|1400|1600"
    },
    "branding": {
      "logo_url": "string",
      "favicon_url": "string",
      "wordmark": "string"
    }
  }
  ```
  - SP: 3 | AC: Schema validado com Pydantic no backend + Zod no frontend
- [ ] **S1.2.1b** — Backend: `GET /public/storefront/config` retorna theme tokens
  - Merge: template defaults + store overrides
  - Cache: Redis 5min TTL
  - SP: 3 | AC: Endpoint retorna theme completo, cache hit em <10ms
- [ ] **S1.2.1c** — Backend: `PATCH /admin/stores/:id/settings` salva theme overrides
  - Validação: cores hex, fonts allowlist, radius range
  - Invalidar cache Redis no save
  - SP: 3 | AC: Save → cache bust → storefront reflete em <5s

#### S1.2.2 — Storefront Theme Provider
- [ ] **S1.2.2a** — `ThemeProvider` component — injects CSS custom properties
  ```tsx
  // Fetch theme on SSR → inject as :root CSS vars
  // --color-primary, --color-secondary, --font-heading, etc.
  ```
  - SP: 5 | AC: SSR renders correct theme, no FOUC
- [ ] **S1.2.2b** — CSS reset + base design tokens file
  - `globals.css` → all `var(--token)` references
  - Typography scale, spacing scale, color system
  - SP: 3 | AC: Zero hardcoded colors/fonts in components
- [ ] **S1.2.2c** — Font loading strategy — `next/font` with theme-driven selection
  - Presets: 3 font pairs (one per template)
  - Dynamic `@font-face` via API response
  - SP: 3 | AC: Correct fonts load on first paint, LCP <2.5s

#### S1.2.3 — Shared Component Library
- [ ] **S1.2.3a** — `Button` — variants (primary/secondary/ghost/danger), sizes (sm/md/lg)
  - Uses CSS vars exclusively
  - SP: 2 | AC: Button renders correctly in all 3 themes
- [ ] **S1.2.3b** — `Card` — product card, info card, stat card
  - Responsive, hover animation, skeleton variant
  - SP: 3 | AC: Cards adapt to theme tokens
- [ ] **S1.2.3c** — `Input/Select/Textarea` — form components
  - Validation states, disabled, focus ring using theme accent
  - SP: 2 | AC: Form components themed
- [ ] **S1.2.3d** — `Badge/Tag` — status badges, category tags
  - SP: 1 | AC: Color-adaptive badges
- [ ] **S1.2.3e** — `Modal/Drawer` — overlay components
  - Backdrop blur, slide animation, focus trap
  - SP: 3 | AC: A11y compliant overlays
- [ ] **S1.2.3f** — `Header/Footer/Nav` — layout components
  - Template-aware: different layouts per template
  - Mobile hamburger menu
  - SP: 5 | AC: 3 layout variants work on mobile + desktop

**Subtotal S1.2**: 33 SP | 12 tasks | 2 dias

---

### S1.3 — Template Presets + API (Dias 5-7)

#### S1.3.1 — Template Registry
- [ ] **S1.3.1a** — Backend: Template model + seed data
  ```python
  class Template(Base):
      id: UUID
      slug: str  # "hangar", "obra", "bossa"
      name: str
      description: str
      preview_image: str
      default_theme: JSON  # full theme tokens
      category: str  # "multi-niche"
      tier: str  # "free", "pro", "enterprise"
      is_active: bool
  ```
  - SP: 3 | AC: 3 templates seeded, queryable
- [ ] **S1.3.1b** — Backend: `GET /admin/templates` — lista templates disponíveis
  - Filtro por tier (based on tenant plan)
  - SP: 2 | AC: Retorna templates com preview URLs
- [ ] **S1.3.1c** — Backend: `POST /admin/stores/:id/apply-template`
  - Copia `default_theme` → `store.settings.theme`
  - Preserva overrides existentes se `merge=true`
  - SP: 3 | AC: Template aplicado, storefront muda

#### S1.3.2 — Template Default Themes (from HTML mockups)
- [ ] **S1.3.2a** — Extract Hangar theme tokens from `Hangar.html`
  - Dark tech: `#1a1a2e` bg, `#e2b714` accent, Space Grotesk + IBM Plex Mono
  - SP: 2 | AC: Tokens match HTML mockup visual
- [ ] **S1.3.2b** — Extract Obra theme tokens from `Obra.html`
  - Warm cream, Anton + IBM Plex Sans, concrete texture, orange accent
  - SP: 2 | AC: Tokens match HTML mockup visual
- [ ] **S1.3.2c** — Extract Bossa theme tokens from `Bossa.html`
  - Soft pink cream, DM Serif Display + DM Sans, paper grain, pink accent
  - SP: 2 | AC: Tokens match HTML mockup visual
- [ ] **S1.3.2d** — Preview images: generate/screenshot for each template
  - Static preview para template selector
  - SP: 2 | AC: 3 preview images disponíveis

#### S1.3.3 — Admin: Alembic Migration
- [ ] **S1.3.3a** — Migration: `templates` table + `stores.template_id` FK
  - SP: 2 | AC: Migration up/down clean
- [ ] **S1.3.3b** — Seed script: insert 3 templates + demo store configs
  - SP: 2 | AC: `make seed` popula templates

**Subtotal S1.3**: 18 SP | 8 tasks | 2 dias

---

### 📋 Semana 1 — Totais

| Bloco | Tasks | SP | Dias |
|-------|-------|----|------|
| S1.1 Admin Stubs | 14 | 40 | 3 |
| S1.2 Design System | 12 | 33 | 2 |
| S1.3 Template Presets | 8 | 18 | 2 |
| **Total S1** | **34** | **91** | **7** |

### ✅ Critérios de saída S1:
- [ ] Admin: zero localStorage stubs
- [ ] Dashboard: dados reais
- [ ] Forgot password: fluxo completo
- [ ] ThemeProvider: SSR working com CSS vars
- [ ] 3 template presets seeded no DB
- [ ] Shared components temizados (Button, Card, Input, Header/Footer)

---

## SEMANA 2 — TEMPLATES + STOREFRONT PREMIUM (Dias 8-14)

### Objetivo: 3 storefronts premium completas + todas as páginas

---

### S2.1 — Template Layouts (Dias 8-10)

> **Contexto**: Cada template usa mesmos componentes mas layout diferente. Header, grid, tipografia, texturas variam.

#### S2.1.1 — Hangar Template (Dark Tech)
- [ ] **S2.1.1a** — Layout: Header com search bar integrada, nav minimalista
  - Graph paper background texture (CSS pattern, not image)
  - Yellow signal accents on hover/focus
  - SP: 5 | AC: Header matches `Hangar.html` reference
- [ ] **S2.1.1b** — Home page: hero com produto destaque + grid editorial
  - "Specs" typography (monospace product specs)
  - Signal yellow CTAs
  - SP: 5 | AC: Home page premium visual, above the fold impacta
- [ ] **S2.1.1c** — Product grid: card estilo "spec sheet"
  - Monospace price, technical product name styling
  - SP: 3 | AC: Product cards match Hangar aesthetic

#### S2.1.2 — Obra Template (Warm Construction)
- [ ] **S2.1.2a** — Layout: Header com mega menu categorias, banner rotativo
  - Concrete texture background (CSS), warm cream base
  - Orange accent pops
  - SP: 5 | AC: Header matches `Obra.html` reference
- [ ] **S2.1.2b** — Home page: hero carousel + featured categories + testimonials
  - Bold Anton headlines, product showcase sections
  - SP: 5 | AC: Home page premium visual
- [ ] **S2.1.2c** — Product grid: card com badge "promoção" + rating stars
  - Clean product cards with warm aesthetic
  - SP: 3 | AC: Product cards match Obra aesthetic

#### S2.1.3 — Bossa Template (Beauty/Lifestyle)
- [ ] **S2.1.3a** — Layout: Header elegante, nav com categorias visuais
  - Paper grain texture, soft pink gradients
  - Serif headlines for editorial feel
  - SP: 5 | AC: Header matches `Bossa.html` reference
- [ ] **S2.1.3b** — Home page: hero editorial + lookbook grid + Instagram-style feed
  - DM Serif Display headlines, lifestyle imagery feel
  - SP: 5 | AC: Home page premium visual
- [ ] **S2.1.3c** — Product grid: card com imagem grande, preço discreto
  - Lifestyle product cards, minimal UI
  - SP: 3 | AC: Product cards match Bossa aesthetic

**Subtotal S2.1**: 39 SP | 9 tasks | 3 dias

---

### S2.2 — Storefront Pages Completas (Dias 10-12)

> **Contexto**: Pages existem mas são básicas. Precisam virar premium para cada template.

#### S2.2.1 — PLP (Product Listing Page)
- [ ] **S2.2.1a** — Filter sidebar: categorias, preço (range slider), marcas, rating
  - Collapsible on mobile, sticky on desktop
  - SP: 5 | AC: Filtros funcionais, URL params sync
- [ ] **S2.2.1b** — Sort + view toggle (grid/list)
  - SP: 2 | AC: Sort por preço/nome/recente/popular
- [ ] **S2.2.1c** — Infinite scroll ou pagination com skeleton loading
  - SP: 3 | AC: Smooth loading, no layout shift
- [ ] **S2.2.1d** — Active filters bar + clear all
  - SP: 2 | AC: Filtros visíveis, removíveis individualmente

#### S2.2.2 — PDP (Product Detail Page)
- [ ] **S2.2.2a** — Image gallery: thumbnails, zoom on hover, lightbox
  - Swiper/carousel for mobile
  - SP: 5 | AC: Multi-image gallery funcional
- [ ] **S2.2.2b** — Variant selector: cor, tamanho com visual pickers
  - Color swatches, size buttons, stock indicator
  - SP: 5 | AC: Variante selecionada → preço/estoque atualiza
- [ ] **S2.2.2c** — Add to cart com animação + toast feedback
  - Quantity selector, buy now button
  - SP: 3 | AC: Add to cart → feedback visual → cart count updates
- [ ] **S2.2.2d** — Tabs: Descrição, Especificações, Avaliações, Frete
  - SP: 3 | AC: Tabs funcionais com conteúdo real
- [ ] **S2.2.2e** — Related products carousel
  - Baseado em categoria/tags
  - SP: 3 | AC: Carousel de produtos relacionados

#### S2.2.3 — Cart Page
- [ ] **S2.2.3a** — Cart redesign: product image, quantity +/-, remove, subtotal
  - Responsive layout (table desktop, cards mobile)
  - SP: 3 | AC: Cart CRUD funcional + visual premium
- [ ] **S2.2.3b** — Shipping calculator (CEP input → ViaCEP + mock frete)
  - SP: 3 | AC: CEP → endereço + opções de frete
- [ ] **S2.2.3c** — Coupon input + validation
  - SP: 2 | AC: Cupom aplicado → desconto refletido
- [ ] **S2.2.3d** — Order summary sidebar (sticky)
  - Subtotal, frete, desconto, total
  - SP: 2 | AC: Cálculos corretos, atualiza em real-time

#### S2.2.4 — Checkout Page
- [ ] **S2.2.4a** — Multi-step checkout: Dados → Entrega → Pagamento → Confirmação
  - Step indicator visual
  - SP: 5 | AC: 4 steps navegáveis, dados persistem entre steps
- [ ] **S2.2.4b** — Address form com ViaCEP autocomplete
  - SP: 3 | AC: CEP → preenche rua/bairro/cidade/UF
- [ ] **S2.2.4c** — Payment method selector: Cartão (Stripe), PIX (MercadoPago), Boleto
  - Visual cards para cada método
  - SP: 5 | AC: 3 métodos selecionáveis
- [ ] **S2.2.4d** — Order confirmation page com resumo + tracking
  - SP: 2 | AC: Pedido confirmado → dados do pedido exibidos

**Subtotal S2.2**: 55 SP | 17 tasks | 3 dias

---

### S2.3 — Storefront Extras (Dias 12-14)

#### S2.3.1 — SEO Foundation
- [ ] **S2.3.1a** — Meta tags dinâmicas (title, description, og:image) por página
  - `generateMetadata()` em cada page
  - SP: 3 | AC: Social share preview correto
- [ ] **S2.3.1b** — JSON-LD: Product, BreadcrumbList, Organization
  - SP: 3 | AC: Google Rich Results Test passa
- [ ] **S2.3.1c** — Sitemap dinâmico + robots.txt
  - `app/sitemap.ts` → gera baseado em produtos/categorias
  - SP: 2 | AC: Sitemap válido, indexável

#### S2.3.2 — UX Polish
- [ ] **S2.3.2a** — Search overlay com sugestões (Meilisearch)
  - Debounce 300ms, highlight matches
  - SP: 5 | AC: Search retorna resultados relevantes em <200ms
- [ ] **S2.3.2b** — Breadcrumbs em PLP/PDP
  - SP: 1 | AC: Navegação hierárquica funcional
- [ ] **S2.3.2c** — Mobile bottom nav (cart, search, account, home)
  - SP: 3 | AC: Bottom nav fixo no mobile
- [ ] **S2.3.2d** — Wishlist toggle (heart icon) com persistência (API ou localStorage)
  - SP: 3 | AC: Wishlist add/remove funcional

#### S2.3.3 — Customer Account Pages
- [ ] **S2.3.3a** — Minha Conta: dados pessoais, endereços, alterar senha
  - SP: 3 | AC: CRUD dados do cliente
- [ ] **S2.3.3b** — Meus Pedidos: lista com status timeline
  - SP: 3 | AC: Pedidos reais exibidos com status
- [ ] **S2.3.3c** — Pedido detalhe: items, tracking, invoice download
  - SP: 2 | AC: Detalhe completo do pedido

**Subtotal S2.3**: 28 SP | 11 tasks | 2 dias

---

### 📋 Semana 2 — Totais

| Bloco | Tasks | SP | Dias |
|-------|-------|----|------|
| S2.1 Template Layouts | 9 | 39 | 3 |
| S2.2 Storefront Pages | 17 | 55 | 3 |
| S2.3 Extras + SEO | 11 | 28 | 2 |
| **Total S2** | **37** | **122** | **7** |

> ⚠️ S2 é a semana mais pesada. Se necessário, Wishlist e Search overlay podem ser deprioritizados.

### ✅ Critérios de saída S2:
- [ ] 3 templates renderizam corretamente na storefront
- [ ] PLP com filtros funcionais
- [ ] PDP com gallery, variantes, reviews tab
- [ ] Cart com shipping calculator + cupom
- [ ] Checkout multi-step com 3 métodos de pagamento
- [ ] SEO: meta tags + JSON-LD + sitemap
- [ ] Customer account pages funcionais

---

## SEMANA 3 — ONBOARDING + PAYMENTS + ADMIN CUSTOMIZER (Dias 15-21)

### Objetivo: Fluxo completo de tenant — do signup ao storefront live

---

### S3.1 — Template Selector e Customizer no Admin (Dias 15-17)

#### S3.1.1 — Template Selector Page
- [ ] **S3.1.1a** — Admin route: `/admin/aparencia` (Appearance)
  - Grid de templates com preview cards
  - Badge: "Ativo", "Pro", "Enterprise"
  - Click → preview modal
  - SP: 5 | AC: 3 templates visíveis com previews
- [ ] **S3.1.1b** — Template preview: iframe com storefront do template
  - Load storefront com `?preview=true&template=hangar`
  - SP: 5 | AC: Preview renderiza storefront real com template selecionado
- [ ] **S3.1.1c** — "Aplicar Template" button → `POST /admin/stores/:id/apply-template`
  - Confirmação modal: "Isso vai substituir seu tema atual"
  - SP: 2 | AC: Template aplicado, storefront muda

#### S3.1.2 — Visual Customizer
- [ ] **S3.1.2a** — Color picker section: primary, secondary, accent, background
  - Color input + hex input + preset palettes
  - Live preview no iframe lateral
  - SP: 8 | AC: Cores mudam em real-time no preview
- [ ] **S3.1.2b** — Typography selector: heading font + body font
  - Dropdown com Google Fonts curadas (15-20 opções)
  - Preview text sample
  - SP: 5 | AC: Font change reflete no preview
- [ ] **S3.1.2c** — Layout options: border radius, spacing, max-width
  - Slider controls
  - SP: 3 | AC: Layout params adjustáveis
- [ ] **S3.1.2d** — Branding: logo upload (MinIO), favicon, wordmark text
  - DragDropUploader (já existe no admin)
  - SP: 3 | AC: Logo uploaded → aparece no header do storefront
- [ ] **S3.1.2e** — "Salvar" → `PATCH /admin/stores/:id/settings`
  - Salva overrides, preserva template base
  - "Resetar para padrão do template" option
  - SP: 3 | AC: Customizations persistem, reset funciona

#### S3.1.3 — Pedido Sob Demanda (Custom Request)
- [ ] **S3.1.3a** — Admin: "Solicitar Design Custom" CTA na página de aparência
  - Form: descrição do que quer, referências visuais (image upload), budget range, prazo
  - SP: 3 | AC: Form submit → cria ticket no backend
- [ ] **S3.1.3b** — Backend: Custom request model + API
  - `custom_design_requests` table
  - `POST /admin/custom-design-request`
  - `GET /admin/custom-design-requests` (lista do tenant)
  - SP: 3 | AC: Request salvo, listável
- [ ] **S3.1.3c** — Email notification: nova solicitação → admin SaaS (você)
  - SP: 2 | AC: Email enviado com detalhes do pedido

**Subtotal S3.1**: 42 SP | 11 tasks | 3 dias

---

### S3.2 — Payments Integration Real (Dias 17-19)

> **Contexto**: Strategy pattern já existe. MercadoPago + Stripe providers implementados. Precisamos do fluxo completo.

#### S3.2.1 — Stripe Integration
- [ ] **S3.2.1a** — Stripe Checkout Session flow
  - `POST /customer/checkout` → cria Stripe session → redirect
  - SP: 3 | AC: Checkout Stripe funciona end-to-end
- [ ] **S3.2.1b** — Stripe webhook handler (`POST /webhooks/stripe`)
  - `checkout.session.completed` → marca pedido como pago
  - `payment_intent.payment_failed` → marca como falho
  - HMAC verification
  - SP: 5 | AC: Webhook processa corretamente, pedido atualiza
- [ ] **S3.2.1c** — Admin: Stripe connect/config na Integrations page
  - API key input (secret/publishable)
  - Webhook endpoint URL exibido para copiar
  - SP: 3 | AC: Tenant configura Stripe keys

#### S3.2.2 — MercadoPago Integration
- [ ] **S3.2.2a** — PIX payment flow
  - `POST /customer/checkout` com `payment_method=pix`
  - Retorna QR code (base64) + copia/cola code
  - Expiração 30min
  - SP: 5 | AC: PIX QR gerado, pagamento confirmado via webhook
- [ ] **S3.2.2b** — Boleto payment flow
  - `POST /customer/checkout` com `payment_method=boleto`
  - Retorna URL do boleto + barcode
  - SP: 3 | AC: Boleto gerado, link funcional
- [ ] **S3.2.2c** — MercadoPago webhook handler (`POST /webhooks/mercadopago`)
  - Payment notification → update order status
  - SP: 3 | AC: Webhook processa, pedido atualiza
- [ ] **S3.2.2d** — Admin: MercadoPago config na Integrations page
  - Access token + public key
  - SP: 2 | AC: Tenant configura MP keys

#### S3.2.3 — Payment UX
- [ ] **S3.2.3a** — Checkout: payment method cards com ícones
  - Visa/Master/PIX/Boleto icons
  - Selected state animation
  - SP: 3 | AC: Visual premium na seleção de pagamento
- [ ] **S3.2.3b** — Order confirmation page: status específico por método
  - PIX: "Aguardando pagamento" + QR + timer
  - Boleto: "Boleto gerado" + link download
  - Cartão: "Pagamento aprovado" ✓
  - SP: 3 | AC: Status correto por método

**Subtotal S3.2**: 30 SP | 9 tasks | 2 dias

---

### S3.3 — Onboarding Flow + Billing (Dias 19-21)

#### S3.3.1 — Onboarding Wizard Enhancement
- [ ] **S3.3.1a** — Wizard steps: Dados da loja → Escolha template → Configure tema → Adicione produtos → Go live
  - Progress indicator
  - Skip option por step
  - SP: 5 | AC: 5 steps navegáveis, progresso salvo
- [ ] **S3.3.1b** — Step "Escolha template": template selector inline
  - Preview cards dos 3 templates
  - "Personalizar depois" option
  - SP: 3 | AC: Template selecionado persiste
- [ ] **S3.3.1c** — Step "Adicione produtos": quick product creation form
  - Nome, preço, imagem, categoria — minimal fields
  - "Importar CSV" CTA
  - SP: 3 | AC: Produto criado aparece no catálogo
- [ ] **S3.3.1d** — Step "Go live": checklist visual
  - ✅ Loja configurada / ✅ Template escolhido / ⚠️ Pagamento não configurado
  - "Publicar loja" CTA
  - SP: 3 | AC: Checklist preciso, publicação funciona

#### S3.3.2 — Tenant Invite Flow
- [ ] **S3.3.2a** — Backend: `POST /admin/tenant/invite` → envia email com magic link
  - JWT invite token, 48h expiry
  - SP: 3 | AC: Email enviado com link funcional
- [ ] **S3.3.2b** — Admin: Invite member UI no Users page
  - Email input + role selector
  - Pending invites list com resend/revoke
  - SP: 3 | AC: Invite sent, status visível

#### S3.3.3 — Billing e Plans (Foundation)
- [ ] **S3.3.3a** — Backend: Plans model (Free/Pro/Enterprise)
  ```
  Free: 50 produtos, 1 user, templates básicos
  Pro: 500 produtos, 5 users, todos templates, analytics
  Enterprise: unlimited, 20 users, API access, prioridade suporte
  ```
  - SP: 3 | AC: Plans definidos, queryable
- [ ] **S3.3.3b** — Admin: Billing page com plan comparison
  - Current plan indicator
  - Upgrade CTA → Stripe Checkout (subscription)
  - SP: 5 | AC: Page exibe plan atual, upgrade funciona
- [ ] **S3.3.3c** — Backend: Plan limits enforcement
  - Middleware: check product count, user count vs plan
  - 402 response quando excede
  - SP: 5 | AC: Limits enforced, clear error messages
- [ ] **S3.3.3d** — Admin: Usage meter widget
  - "23/50 produtos", "1/1 usuários", progress bars
  - SP: 2 | AC: Meters refletem uso real

**Subtotal S3.3**: 35 SP | 10 tasks | 3 dias

---

### 📋 Semana 3 — Totais

| Bloco | Tasks | SP | Dias |
|-------|-------|----|------|
| S3.1 Customizer | 11 | 42 | 3 |
| S3.2 Payments | 9 | 30 | 2 |
| S3.3 Onboarding + Billing | 10 | 35 | 3 |
| **Total S3** | **30** | **107** | **7** |

### ✅ Critérios de saída S3:
- [ ] Admin: template selector + visual customizer funcional
- [ ] Live preview via iframe
- [ ] Custom design request form funcional
- [ ] Stripe checkout end-to-end
- [ ] PIX (QR code) + Boleto end-to-end
- [ ] Onboarding wizard 5-step completo
- [ ] Billing page com 3 plans + Stripe subscription
- [ ] Plan limits enforced

---

## SEMANA 4 — POLISH + TESTING + GO-LIVE (Dias 22-28)

### Objetivo: Produto pronto para mercado — testado, otimizado, observável

---

### S4.1 — Testing Completo (Dias 22-24)

#### S4.1.1 — E2E Tests (Playwright)
- [ ] **S4.1.1a** — E2E: Signup → Onboarding → Template select → Storefront live
  - SP: 5 | AC: Fluxo completo passa
- [ ] **S4.1.1b** — E2E: Add product (admin) → Appears in storefront → Add to cart → Checkout → PIX
  - SP: 5 | AC: Purchase flow completo
- [ ] **S4.1.1c** — E2E: Checkout → Stripe payment → Order status update
  - SP: 3 | AC: Stripe flow E2E
- [ ] **S4.1.1d** — E2E: Template switch → Storefront theme changes
  - SP: 3 | AC: Theme switch verificável
- [ ] **S4.1.1e** — E2E: Custom design request submission
  - SP: 2 | AC: Form submission E2E
- [ ] **S4.1.1f** — E2E: Customer account — login, view orders, edit profile
  - SP: 3 | AC: Account flow completo

#### S4.1.2 — Visual Regression Tests
- [ ] **S4.1.2a** — Screenshot tests: 3 templates × 5 pages = 15 baselines
  - Playwright `toHaveScreenshot()` with theme-specific configs
  - SP: 5 | AC: 15 baselines capturadas, CI gates
- [ ] **S4.1.2b** — Mobile screenshots: 3 templates × 3 breakpoints
  - SP: 3 | AC: 9 mobile baselines

#### S4.1.3 — Unit/Integration Test Gaps
- [ ] **S4.1.3a** — Fix 10 flaky useToast tests
  - SP: 3 | AC: 267/267 passing
- [ ] **S4.1.3b** — Storefront tests: ThemeProvider, Cart, Checkout, Search
  - SP: 5 | AC: Coverage >70% em storefront
- [ ] **S4.1.3c** — API tests: template endpoints, billing, custom requests
  - SP: 3 | AC: Novos endpoints cobertos

**Subtotal S4.1**: 40 SP | 11 tasks | 3 dias

---

### S4.2 — Performance + SEO + A11y (Dias 24-26)

#### S4.2.1 — Performance
- [ ] **S4.2.1a** — Lighthouse audit: target >90 all categories
  - Optimize: images (next/image), fonts (preload), JS bundle
  - SP: 5 | AC: Lighthouse >90 Performance, >90 A11y
- [ ] **S4.2.1b** — Bundle analysis + code splitting review
  - `@next/bundle-analyzer`
  - Target: First Load JS <200kB per page
  - SP: 3 | AC: No page >350kB First Load
- [ ] **S4.2.1c** — Image optimization pipeline
  - MinIO → next/image with loader
  - WebP/AVIF automatic, lazy loading
  - SP: 3 | AC: Images serve optimized format
- [ ] **S4.2.1d** — API response caching strategy
  - Redis cache: catalog (5min), config (5min), categories (15min)
  - `Cache-Control` headers para SSR
  - SP: 3 | AC: Cache hit ratio >80% em catalog reads

#### S4.2.2 — A11y Audit
- [ ] **S4.2.2a** — Storefront a11y audit (axe-core)
  - Fix: color contrast, alt texts, aria labels, focus order
  - SP: 3 | AC: Zero critical a11y violations
- [ ] **S4.2.2b** — Keyboard navigation: full storefront navigable
  - Tab order, Enter/Space actions, Escape to close
  - SP: 2 | AC: All interactive elements keyboard accessible

#### S4.2.3 — SEO Final
- [ ] **S4.2.3a** — Open Graph images: dynamic OG image per product
  - `next/og` ou static fallback
  - SP: 3 | AC: Social share shows product image + title
- [ ] **S4.2.3b** — Canonical URLs + hreflang (PT-BR)
  - SP: 1 | AC: No duplicate content issues

**Subtotal S4.2**: 23 SP | 8 tasks | 2 dias

---

### S4.3 — Observability + Go-Live (Dias 26-28)

#### S4.3.1 — Observability
- [ ] **S4.3.1a** — Health check endpoints
  - `GET /health` → DB + Redis + MinIO + Meilisearch status
  - SP: 2 | AC: Health check covers all dependencies
- [ ] **S4.3.1b** — Structured logging (JSON) em API + Worker
  - Request ID correlation
  - SP: 3 | AC: Logs queryable no Grafana/Loki
- [ ] **S4.3.1c** — Error tracking: Sentry integration (API + Admin + Storefront)
  - Source maps upload para admin/storefront
  - SP: 3 | AC: Errors capturados com stack trace completa
- [ ] **S4.3.1d** — Grafana dashboards: API latency, error rate, active tenants
  - SP: 3 | AC: 1 dashboard com métricas essenciais

#### S4.3.2 — Security Hardening
- [ ] **S4.3.2a** — Rate limiting: API endpoints (100 req/min per tenant)
  - Redis-based rate limiter
  - SP: 3 | AC: Rate limit enforced, 429 response
- [ ] **S4.3.2b** — CORS config review
  - SP: 1 | AC: Only allowed origins
- [ ] **S4.3.2c** — CSP headers + security headers (Caddy)
  - SP: 2 | AC: Security Headers grade A

#### S4.3.3 — Documentation + Deploy
- [ ] **S4.3.3a** — README atualizado: quick start, architecture, deploy guide
  - SP: 3 | AC: New dev can setup in <30min
- [ ] **S4.3.3b** — API documentation: OpenAPI/Swagger auto-generated
  - FastAPI já gera, verificar completude
  - SP: 2 | AC: All endpoints documented
- [ ] **S4.3.3c** — Production deploy checklist
  - `.env.production` template
  - Docker compose production profile
  - Backup script (PostgreSQL + MinIO)
  - SP: 3 | AC: Checklist covers all steps
- [ ] **S4.3.3d** — Demo store setup: 3 stores com dados realistas
  - Produtos, categorias, pedidos de exemplo
  - SP: 3 | AC: 3 demo stores navegáveis com dados

**Subtotal S4.3**: 28 SP | 11 tasks | 3 dias

---

### 📋 Semana 4 — Totais

| Bloco | Tasks | SP | Dias |
|-------|-------|----|------|
| S4.1 Testing | 11 | 40 | 3 |
| S4.2 Performance + SEO | 8 | 23 | 2 |
| S4.3 Go-Live | 11 | 28 | 3 |
| **Total S4** | **30** | **91** | **7** |

### ✅ Critérios de saída S4:
- [ ] 6 E2E tests passando
- [ ] Visual regression baselines: 24 screenshots
- [ ] Lighthouse >90 all categories
- [ ] Zero critical a11y violations
- [ ] Health checks + Sentry + structured logging
- [ ] Rate limiting ativo
- [ ] 3 demo stores live com dados realistas
- [ ] README + deploy docs completos

---

## 📊 SPRINT COMPLETA — RESUMO

| Semana | Foco | Tasks | SP |
|--------|------|-------|----|
| S1 | Foundation | 34 | 91 |
| S2 | Templates + Storefront | 37 | 122 |
| S3 | Onboarding + Payments | 30 | 107 |
| S4 | Polish + Go-Live | 30 | 91 |
| **TOTAL** | | **131** | **411** |

### Velocity esperada (solo + AI):
- ~33 tasks/semana = ~5 tasks/dia
- AI handles: boilerplate, tests, CSS, migrations, docs
- Human focus: architecture decisions, payment integrations, UX reviews

---

## 🎯 Valor de Mercado Ímpar — Diferenciais

| Diferencial | Como entrega |
|-------------|-------------|
| **3 templates premium multi-nicho** | Hangar (tech), Obra (construction), Bossa (beauty) — cada um com identidade visual forte |
| **Visual customizer real-time** | Admin edita cores/fonts/logo → preview live via iframe |
| **PIX nativo** | QR code nativo via MercadoPago — diferencial BR massivo |
| **Hybrid onboarding** | Self-service rápido + canal para design sob demanda |
| **Multi-tenant isolation** | `store_id` em tudo, RBAC 7 roles, cross-tenant guards |
| **Billing integrado** | Free/Pro/Enterprise com limits enforced |
| **Editorial design** | Não é "mais um ecommerce genérico" — é design de revista |
| **Full observability** | Prometheus + Grafana + Loki + Tempo + Sentry |
| **Headless API** | Tenant com dev team pode usar API direto |

---

## ⚠️ Riscos e Mitigações

| Risco | Probabilidade | Impacto | Mitigação |
|-------|--------------|---------|-----------|
| S2 muito pesada (122 SP) | Alta | Atraso S3 | Wishlist + Search overlay → S4 ou backlog |
| Payment webhooks instáveis | Média | Pedidos perdidos | Idempotency keys já existem, retry queue no worker |
| Font loading → CLS | Média | UX ruim | `font-display: swap` + `next/font` preload |
| Stripe subscription config | Média | Billing broken | Start with manual plan assignment, automate after |
| Solo dev burnout | Alta | Sprint para | AI handles 60%+ of boilerplate, focus on decisions |

---

## 🗓️ Daily Standups (Self-Check)

Cada dia, antes de começar:
1. ✅ O que completei ontem?
2. 🎯 O que vou fazer hoje? (max 5 tasks)
3. 🚧 Bloqueios?
4. 📊 Estou no ritmo? (tasks completadas vs planned)
