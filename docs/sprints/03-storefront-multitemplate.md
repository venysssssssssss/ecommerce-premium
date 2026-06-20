# Sprint 03 — Storefront Multi-Template (Vitrine Editorial A/B/C)

**Prioridade:** P1 · **Duração:** ~1–2 semanas · **Depende de:** 01

## Objetivo
Ligar os 3 templates verticais (Hangar/Obra/Bossa) end-to-end e popular 3 lojas demo
navegáveis, provando o diferencial multi-tenant "bonita como marca grande".

## Escopo

### 1. Wire dos presets
- [ ] Ligar `HANGAR` (celulares, terracota/laranja-aço), `OBRA` (construção, amarelo), `BOSSA` (beleza, rosa-coral) — hoje só `EDITORIAL` está ativo.
- [ ] Tokens de tema por preset injetados em runtime (CSS vars) no `layout.tsx`.
- [ ] Primitivos/seções condicionais por template onde divergem (Hero, ProductCard, EditorialBand).
- [ ] Garantir que `resolveStoreConfig` (`apps/storefront/src/lib/theme.ts`) entrega o preset certo por loja.

### 2. Admin "Aparência"
- [ ] Seletor de template + color pickers + painel de merchandising funcionando contra DB.
- [ ] Preview iframe confiável: fallback de `previewUrl` quando storefront não acessível no onboarding.
- [ ] Salvar invalida cache Redis (60s) da config pública.

### 3. Seeds de lojas demo
- [ ] `seed_demo_stores.py`: 3 tenants — FAST SHOPPING (Hangar), Casa Quinta (Obra), Coletivo Lírio (Bossa).
- [ ] 30 produtos por loja com imagens, categorias e estoque.
- [ ] Cada loja com subdomínio/slug resolvendo seu template.

## Arquivos-alvo
- `apps/storefront/src/lib/theme.ts`, `presets.ts`, `app/layout.tsx`, `globals.css`, `tailwind.config.ts`
- `apps/storefront/src/components/**` (Header/Footer/ProductCard/Home/PLP/PDP)
- `apps/admin/src/app/configuracoes/aparencia/page.tsx`
- `apps/api/src/api/v1/public/storefront.py` (config endpoint + cache)
- `apps/api/scripts/seed_demo_stores.py` (novo ou existente)

## Quality Gate
- [ ] 3 lojas demo navegáveis, cada uma com template visualmente distinto.
- [ ] Troca de template no admin persiste e reflete no storefront (após invalidação de cache).
- [ ] Lighthouse storefront das 3 lojas sem regressão grave (validação fina fica na Sprint 07).
