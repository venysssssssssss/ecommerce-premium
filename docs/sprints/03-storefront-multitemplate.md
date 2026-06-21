# Sprint 03 — Storefront Multi-Template (Vitrine Editorial A/B/C)

**Prioridade:** P1 · **Duração:** ~1–2 semanas · **Depende de:** 01

## Objetivo
Ligar os 3 templates verticais (Hangar/Obra/Bossa) end-to-end e popular 3 lojas demo
navegáveis, provando o diferencial multi-tenant "bonita como marca grande".

## Escopo

### 1. Wire dos presets
- [x] `HANGAR` (amarelo #F5C518), `OBRA` (laranja #FF5500), `BOSSA` (rosa #E85A8A) ativos — tokens canônicos em `presets.ts` (frontend) e `schemas.py::PRESET_TOKENS` (backend, espelhados).
- [x] Tokens por preset injetados em runtime via CSS vars (`layout.tsx::buildThemeStyle` + `data-template`).
- [x] Primitivos/seções condicionais por template (já existentes; renderizam por `data-template`/tokens).
- [x] `resolveStoreConfig` entrega o preset certo por loja (merge preset + overrides).

### 2. Admin "Aparência"
- [x] Seletor de template + color pickers + merch contra DB (`PATCH /admin/stores/{id}/settings`).
- [x] Preview iframe via `postMessage` (`theme-preview`) + fallback.
- [x] Salvar invalida cache Redis (60s) da config pública (`store_config_cache.invalidate`).

### 3. Seeds de lojas demo
- [x] `seed_demo_stores` (em `scripts/seed.py`): Conecta Cell (hangar), Obra Fácil (obra), Bossa (bossa).
- [x] Produtos com imagens, categorias, estoque, pedidos demo e flash-pix por loja.
- [x] Cada loja resolve seu template por slug; tokens distintos confirmados na config pública.

## Arquivos-alvo
- `apps/storefront/src/lib/theme.ts`, `presets.ts`, `app/layout.tsx`, `globals.css`, `tailwind.config.ts`
- `apps/storefront/src/components/**` (Header/Footer/ProductCard/Home/PLP/PDP)
- `apps/admin/src/app/configuracoes/aparencia/page.tsx`
- `apps/api/src/api/v1/public/storefront.py` (config endpoint + cache)
- `apps/api/scripts/seed_demo_stores.py` (novo ou existente)

## Quality Gate
- [x] 3 lojas demo navegáveis, cada uma com template visualmente distinto — accents
      `#F5C518`/`#FF5500`/`#E85A8A` na config pública + E2E render (`data-template`/`--accent`).
- [x] Troca de template no admin persiste e reflete no storefront (após invalidação de cache) —
      `PATCH /admin/stores/{id}/settings` + `store_config_cache.invalidate` (`test_store_settings_patch`).
- [~] Lighthouse fino fica para a Sprint 07 (sem regressão estrutural; render distinto confirmado).

## Status final
**Verde** — tokens por template distintos (backend+seed corrigidos), admin Aparência persiste +
invalida cache, 3 lojas demo distintas (data + E2E render obra/laranja). Nota: ~4 produtos/loja
demo (não 30) — suficiente para navegação/diferencial; ampliar é incremental.
