# Sprint — Vitrine Editorial · Multi-tenant Storefront

> **Origem do design**: `Vitrine Editorial.html` (direção C — escolhida). Templates raiz: `Hangar.html` (celulares), `Obra.html` (tintas/construção), `Bossa.html` (beleza/cabelo).
> **Status**: planejado · 3 fases paralelas · 3 modelos · 3 git worktrees
> **Janela**: ≈ 5–7 dias úteis em paralelo (vs. 17–20 sequencial)
> **Data**: 2026-05-27

---

## 1. Contexto

A storefront atual (`apps/storefront`) tem tema gold/dark hardcoded em `globals.css` e `tailwind.config.ts` — viola a promessa multi-tenant da plataforma. Já existe `Store.settings` (Text JSON) em `apps/api/src/infrastructure/db/models.py:93` sem consumidor frontend.

**Objetivo**: refatorar a storefront para nascer da configuração do tenant administrador. 3 templates raiz pré-prontos representando os verticais iniciais. Cada template é um preset de tokens + merchandising; tenants escolhem um e personalizam via admin.

**Templates raiz**:

| Template | Vertical | Paper | Ink | Accent | Display | Body | Mono |
|---|---|---|---|---|---|---|---|
| **Hangar** | celulares (FAST SHOPPING) | `#0F0F11` (dark) | `#E8E5DE` | terracota/laranja-aço | Space Grotesk | Space Grotesk | IBM Plex Mono |
| **Obra** | tintas/construção (Casa Quinta) | `#F2EFE8` | `#0B0B0B` | amarelo-construção | Anton | IBM Plex Sans | IBM Plex Mono |
| **Bossa** | beleza/cabelo (Coletivo Lírio) | `#FBF7F0` | `#1B1916` | rosa-coral | DM Serif Display | DM Sans | DM Mono |

---

## 2. Contrato compartilhado (CONGELAR antes do início das 3 fases)

**Este bloco é a única fronteira entre as fases. Mudanças aqui exigem sincronização das 3 worktrees.**

### 2.1 Schema `Store.settings` JSON

```jsonc
{
  "theme": {
    "template": "hangar" | "obra" | "bossa" | "custom",
    "tokens": {
      "paper":       "#hex",
      "paper_2":     "#hex",
      "card":        "#hex",
      "ink":         "#hex",
      "ink_2":       "#hex",
      "mute":        "#hex",
      "accent":      "#hex",
      "accent_soft": "#hex",
      "accent_ink":  "#hex",
      "alert":       "#hex",
      "radius":      0,
      "paper_chroma":0.04
    },
    "fonts": {
      "display": "Instrument Serif",
      "body":    "Geist",
      "mono":    "JetBrains Mono"
    },
    "wordmark": "FAST SHOPPING",
    "voice":    "comercial" | "industrial" | "editorial"
  },
  "merch": {
    "featured_categories": ["slug1","slug2"],
    "proof_module":  "battery" | "material" | "ingredient",
    "urgency_rule":  "stock" | "pickup" | "edition",
    "payment_priority": ["pix","card","boleto"],
    "whatsapp": { "enabled": true, "number": "+55..." }
  }
}
```

### 2.2 Endpoint público

```
GET /api/public/storefront/config?store=<slug>   (ou via Host header)
→ 200 { theme: {...}, merch: {...}, store: { name, slug, currency, timezone } }
→ 404 se store inativa
Cache: Redis 60s, key = store:config:<slug>
```

### 2.3 Localização dos presets

`packages/ui/src/themes/presets.ts` exporta `HANGAR`, `OBRA`, `BOSSA` (objetos com a forma exata do `theme` acima). **Owner = Fase A**, consumido read-only por Fase B (admin preview) e Fase C (seed).

### 2.4 Permissão admin

`store:settings:write` (já existe em `apps/api/src/domain/entitlements.py`).

### 2.5 Componentes/rotas que NÃO mudam

- Contratos de rota da storefront (paths)
- `Providers`, `RouteGuard`, auth helpers
- Caddy on-demand TLS
- Modelos SQLAlchemy (apenas seed do JSON, sem migration)

---

## 3. Divisão em 3 fases paralelas

### 🟦 Fase A — Foundation + Storefront UI

**Modelo**: Claude Opus 4.7 via Claude Code
**Worktree**: `worktree/A-storefront-design` (branch `feat/vitrine-storefront`)
**Estimativa solo**: ≈ 9 dias úteis
**Escopo**: o coração arquitetural — sistema de tokens, refatoração total dos componentes da storefront, presets compartilhados.

#### Entregas

1. `packages/ui/src/themes/presets.ts` — exporta `HANGAR`, `OBRA`, `BOSSA` (formato §2.1).
2. `apps/storefront/src/lib/theme.ts` — `resolveStoreConfig(host|slug)` server-side, cached via `unstable_cache`.
3. `apps/storefront/src/app/layout.tsx` — injeta CSS vars no `<html style>` e fontes via `next/font` (preload condicional por template).
4. `apps/storefront/src/app/globals.css` — remover gold/dark hardcoded; CSS vars + classes base.
5. `apps/storefront/tailwind.config.ts` — cores apontam para `var(--paper)`, `var(--ink)`, `var(--accent)`.
6. Primitivos em `apps/storefront/src/components/ui/`: `Chip`, `Button` (sólido/ghost/link), `SectionHeader`, `Frame`.
7. Layout: reescrita de `Header.tsx`, `Footer.tsx`.
8. Catalog: `ProductCard.tsx` (4:5, lote mono, ficha de prova).
9. Home (`app/page.tsx`): `HeroFeature`, `CategoryList`, `FeaturedGrid`, `EditorialBand`.
10. PLP (`app/produtos/page.tsx`): `FilterBar` horizontal mono, `SortSelect`, grid 4/3/2/1.
11. PDP (`app/produtos/[slug]/page.tsx`): `Gallery`, `VariantSelector`, `ProofSheet` (lê `merch.proof_module`), `BuyBox` sticky mobile, `ReviewList`.
12. Cart (`app/carrinho/page.tsx`): `CartTable`, `CouponInline`, `CartTotal` display 32.
13. Checkout (`app/checkout/page.tsx`): 3 blocos colapsáveis (`IdentificationBlock`/`ShippingBlock`/`PaymentBlock`), `OrderSummary` sticky 380px, pagamento ordenado por `merch.payment_priority`.
14. Conta/pedidos: `OrderCard`, `OrderTimeline`, `AddressBlock`, `EmptyShelf`, `ErrorPanel`, `Skeletons` planos.
15. Dev-only `/dev/tokens` renderizando palette+typespecs para diff visual contra `Vitrine Editorial.html` §04.

#### Verificação (responsabilidade A)

- `pnpm --filter storefront typecheck && build && test` verde.
- 1 CTA primário por surface (audit visual manual).
- `/dev/tokens` sob 3 presets via query `?theme=hangar|obra|bossa`.

#### Dependências externas

- **Bloqueia início**: contrato §2 congelado.
- **Consome de B**: endpoint `/api/public/storefront/config` — pode mockar localmente até B entregar; usar fixture JSON em `apps/storefront/src/lib/themes/__fixtures__/`.
- **Bloqueia merge**: nenhuma (depois de §2 congelado, A é autossuficiente).

#### Files owned

- `apps/storefront/**` (exclusivo)
- `packages/ui/src/themes/presets.ts` (exclusivo)
- `packages/ui/src/components/**` (compartilha com B se necessário; coordenar via PR)

---

### 🟩 Fase B — API config + Admin "Aparência"

**Modelo**: GPT-5.5 via Codex CLI
**Worktree**: `worktree/B-backend-admin` (branch `feat/vitrine-backend-admin`)
**Estimativa solo**: ≈ 5 dias úteis
**Escopo**: contratos de API + editor visual no painel admin. Trabalho de CRUD bem definido com contratos rígidos.

#### Entregas

1. `apps/api/src/api/v1/public/storefront.py` — endpoint `GET /api/public/storefront/config` (§2.2).
2. `apps/api/src/domain/stores/schemas.py` — Pydantic `ThemeConfig`, `MerchConfig`, `StoreSettings` espelhando §2.1.
3. `apps/api/src/api/v1/stores/router.py` — `PATCH /api/v1/stores/{id}/settings` com validação Pydantic + RBAC `store:settings:write`.
4. Cache Redis 60s key `store:config:<slug>`, invalidação no PATCH.
5. Testes pytest:
   - `tests/integration/test_storefront_public.py` — GET cache + 404.
   - `tests/integration/test_store_settings_patch.py` — PATCH valida schema + RBAC.
6. `apps/admin/src/app/configuracoes/aparencia/page.tsx`:
   - Seletor de template (4 cards: Hangar/Obra/Bossa/Custom) lendo `packages/ui/src/themes/presets.ts`.
   - Customizador de tokens (color pickers accent/paper/ink, dropdown fontes whitelist, textarea wordmark).
   - Painel Merchandising (multi-select categorias, dropdown proof_module, lista ordenável payment_priority, toggle+input WhatsApp).
   - Preview iframe `<iframe src="${storefrontUrl}?store=<slug>&preview=1">` recarregando ao salvar.
   - Botão "Salvar" → `updateStoreSettings(id, payload)`.
7. `apps/admin/src/lib/api.ts` — adicionar `getStoreSettings(id)`, `updateStoreSettings(id, payload)`.

#### Verificação (responsabilidade B)

- `pnpm --filter admin typecheck && build`, `ruff && mypy && pytest apps/api/src/tests/integration/test_storefront_public.py test_store_settings_patch.py` verdes.
- Trocar accent via admin, recarregar storefront fixture, ver cor refletida.

#### Dependências externas

- **Bloqueia início**: contrato §2 congelado + presets de A acessíveis (B pode importar tipos via mock até A merger).
- **Bloqueia merge**: presets de A precisam existir como import; coordenar ordem de merge.

#### Files owned

- `apps/api/src/api/v1/public/storefront.py` (criar)
- `apps/api/src/api/v1/stores/router.py` (criar ou editar existente)
- `apps/api/src/domain/stores/schemas.py` (criar)
- `apps/api/src/infrastructure/cache/store_config.py` (criar)
- `apps/api/src/tests/integration/test_storefront_public.py`, `test_store_settings_patch.py` (criar)
- `apps/admin/src/app/configuracoes/aparencia/**` (criar)
- `apps/admin/src/lib/api.ts` (editar — bloco isolado de novas funções)

---

### 🟧 Fase C — Seeds 3 lojas + Catálogos + QA E2E

**Modelo**: Antigravity CLI (Opus 4.6 / Gemini 3.5 Flash)
**Worktree**: `worktree/C-seeds-qa` (branch `feat/vitrine-seeds-qa`)
**Estimativa solo**: ≈ 5 dias úteis
**Escopo**: dados de demonstração + bateria de QA. Trabalho amplo mas mecânico — bom fit para modelo rápido.

#### Entregas

1. `apps/api/src/scripts/seed_demo_stores.py` (novo script independente do seed atual):
   - Cria 3 tenants/stores:
     - **FAST SHOPPING** (slug `fast-shopping`, template `hangar`)
     - **Casa Quinta** (slug `casa-quinta`, template `obra`)
     - **Coletivo Lírio** (slug `coletivo-lirio`, template `bossa`)
   - Cada store: 4 categorias + 12 produtos com SKU, lote, foto placeholder (`picsum.photos`).
   - Cada store: `Store.settings` populado com preset correto + ajustes de merch.
2. Catálogos por vertical:
   - FAST SHOPPING: iPhone 15 Pro Max, Galaxy A55, capas MagSafe, JBL Wave Buds, etc.
   - Casa Quinta: tintas Suvinil/Coral, massa corrida, rolos, pincéis.
   - Coletivo Lírio: shampoo, máscara capilar, batom, esmalte, perfume.
3. Reviews fictícios (3 por produto) com texto editorial coerente com cada voz.
4. `tests/e2e/storefront-visual/` (Playwright):
   - Matriz 3 templates × 6 viewports (360/414/768/1024/1280/1440) = 18 specs.
   - Snapshots de home, PLP, PDP, cart, checkout.
   - Baseline gerado na 1ª execução; falha em divergência > 0.5%.
5. `tests/e2e/storefront-a11y/` (Playwright + `@axe-core/playwright`):
   - 5 surfaces × 3 templates = 15 checks AA.
6. `docs/sprint/vitrine-editorial-resultados.md` — relatório final com screenshots dos 3 storefronts + tabela de a11y.
7. `docs/development/3-templates-storefront.md` — guia "como criar um 4º template" (passo a passo, com base nos 3 existentes).

#### Verificação (responsabilidade C)

- `python -m apps.api.src.scripts.seed_demo_stores` cria 3 stores sem erros.
- `pnpm playwright test tests/e2e/storefront-visual` verde após baseline.
- `pnpm playwright test tests/e2e/storefront-a11y` sem violações críticas.
- 3 storefronts acessíveis em local: `localhost:3000?store=<slug>`.

#### Dependências externas

- **Bloqueia início**: contrato §2 + presets de A disponíveis em `packages/ui/` (pode mockar).
- **Bloqueia teste E2E**: storefront de A precisa estar funcional. C escreve specs cedo contra fixtures, executa baseline após merge de A.

#### Files owned

- `apps/api/src/scripts/seed_demo_stores.py` (criar — script novo, não toca o seed existente)
- `tests/e2e/storefront-visual/**` (criar)
- `tests/e2e/storefront-a11y/**` (criar)
- `docs/sprint/vitrine-editorial-resultados.md` (criar)
- `docs/development/3-templates-storefront.md` (criar)

---

## 4. Orquestração via git worktrees

### 4.1 Setup inicial (executado uma vez)

```bash
cd /home/vanys/BIG/ecommerce-premium

# branch raiz para o sprint (todos os 3 ramificam daqui)
git checkout -b sprint/vitrine-editorial master
# commit do contrato (este documento + presets vazios stub)
git commit -am "sprint(vitrine): freeze contract (schema + endpoint + presets stub)"
git push -u origin sprint/vitrine-editorial

# worktrees paralelas
git worktree add -b feat/vitrine-storefront    ../ecommerce-premium-A sprint/vitrine-editorial
git worktree add -b feat/vitrine-backend-admin ../ecommerce-premium-B sprint/vitrine-editorial
git worktree add -b feat/vitrine-seeds-qa      ../ecommerce-premium-C sprint/vitrine-editorial
```

### 4.2 Atribuição

| Worktree | Path | Branch | Modelo / CLI |
|---|---|---|---|
| A | `../ecommerce-premium-A` | `feat/vitrine-storefront` | Claude Opus 4.7 · Claude Code |
| B | `../ecommerce-premium-B` | `feat/vitrine-backend-admin` | GPT-5.5 · Codex CLI |
| C | `../ecommerce-premium-C` | `feat/vitrine-seeds-qa` | Opus 4.6 / Gemini 3.5 Flash · Antigravity CLI |

### 4.3 Regras de coexistência

1. **Contrato §2 é imutável durante o sprint**. Qualquer mudança exige PR em `sprint/vitrine-editorial` + rebase das 3 worktrees.
2. **Ownership de arquivos é exclusivo** conforme listado em cada fase. Edição cruzada → PR comment + handoff.
3. **Fixtures locais**: cada fase mock o que precisa das outras (A mock o endpoint, B mock os presets se A ainda não mergeou, C mock storefront para escrever specs E2E).
4. **Commits frequentes**: cada worktree commita pelo menos diariamente em sua branch.
5. **Sincronização**: rebase semanal contra `sprint/vitrine-editorial`.

### 4.4 Ordem de merge

```
1. A presets stub        → sprint/vitrine-editorial   (dia 1 — contrato)
2. A foundation (1-6)    → sprint/vitrine-editorial   (dia 3)
3. B endpoint (1-5)      → sprint/vitrine-editorial   (dia 3 — paralelo a A)
4. A resto (7-15)        → sprint/vitrine-editorial   (dia 6)
5. B admin (6-7)         → sprint/vitrine-editorial   (dia 5)
6. C seeds (1-3)         → sprint/vitrine-editorial   (dia 4)
7. C E2E (4-7)           → sprint/vitrine-editorial   (dia 7 — depois de A+B)
8. sprint/vitrine-editorial → master                  (dia 7+)
```

### 4.5 Cleanup pós-merge

```bash
git worktree remove ../ecommerce-premium-A
git worktree remove ../ecommerce-premium-B
git worktree remove ../ecommerce-premium-C
git branch -d feat/vitrine-storefront feat/vitrine-backend-admin feat/vitrine-seeds-qa
```

---

## 5. Critérios de aceitação (do sprint, alinhados ao §10 da proposta)

1. **Distinção visual**: revisor sênior reconhece em < 10s o sistema editorial nas 3 lojas.
2. **CTA único por surface**: audit visual sem 2 botões primários competindo.
3. **Tipografia comercial**: SKU/preço/lote em mono no PDP × 3 templates.
4. **Mobile thumb-test**: CTAs alcançáveis no terço inferior em 390px × 3 templates.
5. **Trocador 14 tokens**: alterar accent + paper + fonts via admin converte visualmente um tenant em outro sem fork.
6. **WCAG AA**: contraste ≥ 4.5 em todo texto, foco visível, 0 violações críticas axe-core.
7. **Build verde**: `pnpm -w typecheck && pnpm -w build && pnpm -w test` sem novos warnings.
8. **Seed verde**: `python -m apps.api.src.scripts.seed_demo_stores` cria 3 stores acessíveis.

---

## 6. Riscos

| Risco | Mitigação | Owner |
|---|---|---|
| Bundling de 9 fontes (3 templates × 3 famílias) | `next/font` condicional, preload só da família ativa | A |
| Regressão do tema dourado existente | Flag `NEXT_PUBLIC_LEGACY_THEME=1` mantida até Fase 06 | A |
| Drift do schema §2.1 entre Pydantic e TS | Gerar TS types via `datamodel-codegen` ou validar com snapshot test | B |
| Conflito merge em `packages/ui/` | A owna `themes/`, B só importa; coordenar via PR | A+B |
| Snapshots Playwright instáveis por fontes | Esperar `document.fonts.ready` antes de cada snapshot | C |
| Modelo Gemini sem contexto profundo do repo | C recebe contrato §2 + presets como input; trabalho é mecânico/templated | — |

---

## 7. Anexos / referências

- Proposta de design: `Vitrine Editorial.html` (raiz)
- Templates raiz: `Hangar.html`, `Obra.html`, `Bossa.html` (raiz)
- Mocks de jornada: `mocks/{home,plp,pdp,cart,checkout,empty,order,mobile-*}.html`
- Modelo de dados existente: `apps/api/src/infrastructure/db/models.py` (Tenant linha 62, Store linha 93)
- RBAC: `apps/api/src/domain/entitlements.py`
