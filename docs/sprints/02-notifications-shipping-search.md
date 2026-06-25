# Sprint 02 — Notificações, Frete real & Busca em tempo real

**Prioridade:** P0/P1 · **Duração:** ~1–2 semanas · **Depende de:** 01

## Objetivo
Completar o que falta para uma compra "de verdade": cliente recebe notificações, vê frete real
no checkout, e encontra produtos novos imediatamente na busca.

## Escopo

### 1. Despacho de notificações completo
- [x] Eventos `order_created` (checkout), `order_paid` (webhook), `order_shipped`/`order_canceled` (admin status) emitidos no outbox com `customer_email`/`customer_phone`.
- [x] Canais email + WhatsApp via `NotificationService`; worker `process_notifications` despacha; retry/dead-letter existentes.
- [x] Test send no admin (`POST /admin/notifications/test-send`) dispara template real (email/WhatsApp).
- [x] Templates PT-BR com variáveis corretas (`domain/notifications/templates.py`).

### 2. Frete real (transportadora)
- [x] Adapter provider-agnóstico `infrastructure/shipping` (Protocol + `FakeShippingProvider` + `MelhorEnvioProvider` HTTP) com factory por config/loja.
- [x] Resultado persistido no cart (`shipping_cost` + novo `shipping_days`/`shipping_service`, migração 018).
- [x] CEP lookup server-side (`GET /public/cep/{cep}` via ViaCEP, fake em test).
- [x] Checkout exibe opções de frete + prazo (radio com custo/dias); pickup permanece offline.

### 3. Busca em tempo real (Meilisearch)
- [x] Reindex incremental em create/update/delete de produto + variantes (hooks no CRUD admin).
- [x] Job de reindex completo: cron `reindex_search` no worker + `POST /admin/search/reindex` sob demanda.
- [x] Teste: produto criado é buscável em segundos (`test_search_realtime.py`).

### 4. UX de carrinho
- [x] Aviso de expiração de carrinho no storefront (`/carrinho`, usa `expires_at`).

## Arquivos-alvo
- `apps/api/src/domain/notifications/*`, `infrastructure/queue/worker.py`
- `apps/api/src/api/v1/customer/cart.py` (shipping), novo `infrastructure/shipping/*`
- `apps/api/src/api/v1/admin/products.py` (hook reindex), `infrastructure/search/*`
- `apps/storefront/src/app/checkout/[cartId]/page.tsx`, `apps/storefront/src/app/carrinho/page.tsx`
- `apps/admin/src/app/notificacoes/page.tsx`

## Quality Gate
- [x] Checkout mostra **frete real** + prazo (≠ 0) para CEP válido — E2E `sprint02-shipping.spec.ts`.
- [x] Produto recém-criado é **buscável na hora** — `test_search_realtime.py`.
- [x] Emails/WhatsApp de pedido chegam para os 3 eventos principais — emissão testada
      (`test_money_path_rails`, `test_notifications_dispatch`) + entrega Mailpit (`test_order_email_mailpit`).

## Status final
**Verde** — 220 pytest + storefront E2E 22/22 + freight E2E. Adapters reais (Melhor Envio/ViaCEP)
prontos atrás de interface; sandbox/credenciais reais quando disponíveis (ver `docs/SECRETS.md`).
