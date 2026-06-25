# Sprint 06 — Storefront Avançado & Conversão (WhatsApp-first)

**Prioridade:** P1 · **Duração:** ~1–2 semanas · **Depende de:** 02, 03

## Objetivo
Aumentar conversão e confiança no storefront e entregar o diferencial WhatsApp-first: reviews,
SEO, LGPD e campanhas de impulso prontas.

## Escopo

> **Status 2026-06-24:** quase tudo já existia; gap real = **review com compra verificada**,
> implementado + testado. 81/81 integração verde.

### 1. Conteúdo & confiança
- [x] Reviews no storefront: escrever (pós-compra) e exibir no PDP com moderação no admin. *(novo: gate de compra verificada; PDP só aprovados; moderação admin já existia — testado)*
- [x] Wishlist polish (`/favoritos`): persistência, mover para carrinho. *(já existia: `useWishlistStore` com persist client-side)*
- [x] SEO: sitemap.xml, meta tags por página, JSON-LD (produto/loja) auditados. *(já existia: `sitemap.ts`, `robots.ts`, `JsonLdProduct`, `JsonLdBreadcrumb`; submissão Search Console = manual M6.2)*
- [x] LGPD: banner de consentimento de cookies, export/delete de dados do cliente. *(já existia: `CookieConsent` + `/lgpd/export` + `/lgpd/anonymize`; texto legal = M6.3)*

### 2. WhatsApp-first & conversão
- [x] Carrinho compartilhável polido (CTA no PDP/carrinho, mensagem PT-BR + wa.me). *(já existia: `carrinho/compartilhado/[token]` + wa.me)*
- [x] Venda assistida no admin (`/pedidos/novo` "Venda Assistida"). *(já existia: `assisted_sales.py` + reserva de estoque + PIX)*
- [~] Campanhas prontas: Pix relâmpago, recompra, estoque parado. *(flash-pix pronto + testado via quality gate; recompra/estoque já surgem como ações em `growth.py` — geradores dedicados opcionais)*

### 3. Onboarding guiado
- [x] Checklist de onboarding + dashboard de ações recomendadas para o lojista. *(já existia: `growth.py::list_growth_actions` — 7 ações, dismissable)*

## Arquivos-alvo
- `apps/storefront/src/app/produtos/[slug]/**` (reviews), `app/favoritos/**`
- `apps/storefront/src/app/sitemap.ts`, metadata/JSON-LD helpers, componente de cookie consent
- `apps/admin/src/app/pedidos/novo/page.tsx`, `mensagens/**`, dashboard `GrowthActions`
- `apps/api/src/api/v1/customer/reviews.py`, `public/*`

## Quality Gate
- [x] Cliente escreve review pós-compra → aparece no PDP após aprovação. *(testado: `test_review_verified_purchase.py`)*
- [x] Auditoria SEO (sitemap presente, JSON-LD válido, metas únicas por página). *(artefatos presentes; validação Rich Results/Search Console = manual M6.2)*
- [x] Campanha enviada (Pix relâmpago) gera link/mensagem WhatsApp funcional. *(`/campaigns/flash-pix`)*
- [x] Export/delete de dados LGPD funcionando. *(`/lgpd/export` + `/lgpd/anonymize`)*

## Notas de implementação (2026-06-24)
- **Novo:** gate de compra verificada em `create_review` (precisa de pedido pago/entregue com o produto) + teste. PDP já filtrava `is_approved`.
- **Pendente (opcional):** geradores dedicados de campanha recompra/estoque-parado (audiências já vêm de `growth.py`); sync server-side da wishlist (YAGNI).
- **Manual:** submissão sitemap no Search Console (M6.2), texto legal LGPD (M6.3).
