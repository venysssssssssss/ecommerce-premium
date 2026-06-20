# Sprint 01 — Money Path Hardening & Payment Go-Live

**Prioridade:** P0 (bloqueia receita) · **Duração:** ~1–2 semanas · **Depende de:** —

## Objetivo
Tornar o caminho do dinheiro correto e confiável, e ligar os 3 trilhos de pagamento (PIX +
cartão + boleto) com providers reais, webhooks verificados e sem vazamento de estoque.

## Escopo

### 1. Fix outbox race (notificações famintas)
- [ ] `process_outbox_events` (`worker.py:18`) deve **pular** event_types que são
      `NotificationEvent` (deixar para `process_notifications`) — ou remover o stub genérico.
- [ ] Garantir que `process_notifications` recebe todos os eventos de notificação pendentes.
- [ ] Teste: criar pedido → evento `order_created` permanece até `process_notifications`
      despachar (não vira `processed` prematuramente).

### 2. Fix stock leak de PIX/boleto expirado
- [ ] No checkout, criar linha `StockReservation` (com `expires_at`) ao reservar **ou**
      adicionar sweeper de pedidos `pending_payment` expirados que devolve `reserved_quantity`.
- [ ] Garantir consistência com `release_expired_reservations` (`worker.py:187`).
- [ ] Teste: pedido PIX criado e não pago → após expiração, `reserved_quantity` volta ao valor original.

### 3. Ligar PIX + cartão + boleto reais (both day one)
- [ ] Config por-loja de credenciais (Stripe + Mercado Pago) via `admin/integracoes`, persistidas em DB (não `.env`).
- [ ] Ambos webhook secrets configurados e verificação de assinatura ativa.
- [ ] Factory resolve provider real por loja; `fake` só em dev/test (já barrado por `production_checks`).
- [ ] Teste sandbox por trilho: PIX (QR + 30min), cartão (Stripe Checkout redirect), boleto (PDF + 3d) → webhook → pedido `paid`.

### 4. Secrets & config
- [ ] Remover defaults de `.env`/`docker-compose.yml` (POSTGRES_PASSWORD, MINIO, MEILI).
- [ ] `PAYMENT_PROVIDER` real; documentar fluxo de secrets para prod.
- [ ] `production_checks` cobre os novos requisitos (chaves + webhook secrets presentes).

## Arquivos-alvo
- `apps/api/src/infrastructure/queue/worker.py`
- `apps/api/src/api/v1/customer/checkout.py`
- `apps/api/src/infrastructure/payments/factory.py`, `stripe_checkout.py`, `mercado_pago.py`
- `apps/api/src/api/v1/webhooks/stripe.py`, `payment.py`
- `apps/api/src/core/config.py`, `core/production_checks.py`
- `.env`, `docker-compose.yml`

## Quality Gate
- [ ] Transação sandbox real em **cada** trilho (PIX, cartão, boleto) → pedido vira `paid` via webhook.
- [ ] Email de confirmação de pedido **chega** (Mailpit/SMTP).
- [ ] Pedido PIX não pago → estoque liberado após expiração (sem leak).
- [ ] `pytest` dos testes de checkout/webhook/worker verdes.
