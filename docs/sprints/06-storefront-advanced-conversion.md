# Sprint 06 — Storefront Avançado & Conversão (WhatsApp-first)

**Prioridade:** P1 · **Duração:** ~1–2 semanas · **Depende de:** 02, 03

## Objetivo
Aumentar conversão e confiança no storefront e entregar o diferencial WhatsApp-first: reviews,
SEO, LGPD e campanhas de impulso prontas.

## Escopo

### 1. Conteúdo & confiança
- [ ] Reviews no storefront: escrever (pós-compra) e exibir no PDP com moderação no admin.
- [ ] Wishlist polish (`/favoritos`): persistência, mover para carrinho.
- [ ] SEO: sitemap.xml, meta tags por página, JSON-LD (produto/loja) auditados.
- [ ] LGPD: banner de consentimento de cookies, export/delete de dados do cliente.

### 2. WhatsApp-first & conversão
- [ ] Carrinho compartilhável polido (CTA no PDP/carrinho, mensagem PT-BR + wa.me).
- [ ] Venda assistida no admin (`/pedidos/novo` "Venda Assistida"): autocomplete produto, cliente rápido, retirada/local/shipping, PIX gerado + mensagem pronta (S11.6).
- [ ] Campanhas prontas: Pix relâmpago, recompra, estoque parado.

### 3. Onboarding guiado
- [ ] Checklist de onboarding + dashboard de ações recomendadas para o lojista.

## Arquivos-alvo
- `apps/storefront/src/app/produtos/[slug]/**` (reviews), `app/favoritos/**`
- `apps/storefront/src/app/sitemap.ts`, metadata/JSON-LD helpers, componente de cookie consent
- `apps/admin/src/app/pedidos/novo/page.tsx`, `mensagens/**`, dashboard `GrowthActions`
- `apps/api/src/api/v1/customer/reviews.py`, `public/*`

## Quality Gate
- [ ] Cliente escreve review pós-compra → aparece no PDP após aprovação.
- [ ] Auditoria SEO (sitemap presente, JSON-LD válido, metas únicas por página).
- [ ] Campanha enviada (Pix relâmpago) gera link/mensagem WhatsApp funcional.
- [ ] Export/delete de dados LGPD funcionando.
