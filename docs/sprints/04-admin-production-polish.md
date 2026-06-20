# Sprint 04 — Admin Production Polish

**Prioridade:** P1 · **Duração:** ~1–2 semanas · **Depende de:** 01, 02

## Objetivo
Fechar os gaps operacionais do admin que travam um lojista pagante: configuração de email,
devoluções, domínio próprio, inspeção de webhooks e edge-cases de catálogo.

## Escopo

### 1. Configuração & integrações
- [ ] Form de credencial SMTP/SendGrid em `/configuracoes` (email tab) + teste de entrega.
- [ ] Inspector de payload de webhook + fila de retry em `/integracoes` (hoje só status code).
- [ ] Toggle Stripe test/live com aviso de ambiente.

### 2. Domínio & loja
- [ ] Verificação de domínio custom (CNAME/TXT), suporte multi-domínio (hoje só slug).
- [ ] Confiabilidade do live preview do storefront durante onboarding.

### 3. Operação de pedidos
- [ ] Fluxo Devolução/Reembolso (RMA) no detalhe do pedido: criar RMA → etiqueta → tracking.
- [ ] Reembolso conectado ao provider (Stripe/MP refund).

### 4. Catálogo & clientes (edge-cases)
- [ ] Unicidade de SKU no import (detecção de conflito em lote).
- [ ] Segmentos custom de cliente (regras), além dos pré-definidos.
- [ ] Regras de promoção por segmento/região.
- [ ] Bulk user invite (CSV) em `/usuarios`.

### 5. Robustez de UI
- [ ] Dashboard com métricas reais (auditar mocks remanescentes).
- [ ] Todas as páginas admin: 0 erros não tratados, empty states e loading consistentes.

## Arquivos-alvo
- `apps/admin/src/app/configuracoes/page.tsx`, `configuracoes/aparencia/page.tsx`
- `apps/admin/src/app/integracoes/page.tsx`
- `apps/admin/src/app/pedidos/**` (RMA), `apps/api/src/api/v1/admin/orders.py`
- `apps/admin/src/app/produtos/importar/page.tsx`, `clientes/**`, `promocoes/**`, `usuarios/**`
- `apps/api/src/api/v1/admin/*` correspondentes

## Quality Gate
- [ ] Cada fluxo novo (SMTP test, RMA, verificação de domínio, bulk invite) com E2E Playwright verde.
- [ ] Reembolso real em sandbox reflete status no pedido.
- [ ] Nenhuma página admin com erro não tratado (smoke de todas as rotas).
