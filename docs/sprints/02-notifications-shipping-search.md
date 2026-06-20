# Sprint 02 — Notificações, Frete real & Busca em tempo real

**Prioridade:** P0/P1 · **Duração:** ~1–2 semanas · **Depende de:** 01

## Objetivo
Completar o que falta para uma compra "de verdade": cliente recebe notificações, vê frete real
no checkout, e encontra produtos novos imediatamente na busca.

## Escopo

### 1. Despacho de notificações completo
- [ ] Cobrir eventos: `order_created`, `order_paid`, `order_shipped`, reset de senha, recibo de pagamento.
- [ ] Canais email + WhatsApp via `NotificationService`; fallback e retry/dead-letter já existentes.
- [ ] Test send no admin (`/notificacoes`) dispara template real para endereço de teste.
- [ ] Templates revisados PT-BR com variáveis corretas.

### 2. Frete real (transportadora)
- [ ] Integração com transportadora (Melhor Envio ou Correios): cálculo de frete por CEP + dimensões/peso.
- [ ] Resultado persistido no cart (`shipping_cost`, prazo) — hoje fica 0.
- [ ] CEP lookup server-side (não só client viacep); resultado usado no cálculo.
- [ ] Checkout exibe opções de frete + prazo; pickup permanece offline.

### 3. Busca em tempo real (Meilisearch)
- [ ] Reindex incremental em create/update/delete de produto (hook no CRUD admin).
- [ ] Job de reindex completo sob demanda (admin/integrações ou comando).
- [ ] Teste: produto criado no admin aparece em `/public/search` em segundos.

### 4. UX de carrinho
- [ ] Aviso de expiração de carrinho no storefront (carrinho expira em 7d).

## Arquivos-alvo
- `apps/api/src/domain/notifications/*`, `infrastructure/queue/worker.py`
- `apps/api/src/api/v1/customer/cart.py` (shipping), novo `infrastructure/shipping/*`
- `apps/api/src/api/v1/admin/products.py` (hook reindex), `infrastructure/search/*`
- `apps/storefront/src/app/checkout/[cartId]/page.tsx`, `apps/storefront/src/app/carrinho/page.tsx`
- `apps/admin/src/app/notificacoes/page.tsx`

## Quality Gate
- [ ] Checkout mostra **frete real** + prazo (≠ 0) para CEP válido.
- [ ] Produto recém-criado é **buscável na hora**.
- [ ] Emails/WhatsApp de pedido chegam para os 3 eventos principais.
