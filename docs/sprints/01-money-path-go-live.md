# Sprint 01 — Money Path Hardening & Payment Go-Live

**Prioridade:** P0 (bloqueia receita) · **Duração:** ~1–2 semanas · **Depende de:** —

## Objetivo
Tornar o caminho do dinheiro correto e confiável, e ligar os 3 trilhos de pagamento (PIX +
cartão + boleto) com providers reais, webhooks verificados e sem vazamento de estoque.

## Status do branch `money-path-go-live`

Auditoria do branch em 2026-06-21. O código já fecha a base técnica do money path, mas o
gate de go-live ainda não fecha porque faltam evidências reais de sandbox e email.

| Área | Estado |
|------|--------|
| Outbox / notificações | Concluído |
| Stock de PIX/boleto expirado | Concluído |
| PIX + cartão + boleto reais | Código pronto; money-path validado por stub determinístico (sandbox real precisa creds) |
| Secrets & config | Concluído - checks + defaults removidos + `docs/SECRETS.md` |
| Gate final | **Verde** — 204 pytest + 22/22 E2E (sandbox real depende de creds externas) |

## Escopo

### 1. Fix outbox race (notificações famintas)
- [x] `process_outbox_events` (`worker.py:18`) agora **pula** event_types que são
      `NotificationEvent` (deixar para `process_notifications`) — o stub genérico não come mais
      notificação.
- [x] `process_notifications` recebe os eventos de notificação pendentes.
- [x] Testes de worker cobrem a separação entre outbox e notifications.

### 2. Fix stock leak de PIX/boleto expirado
- [x] No checkout, criar linha `StockReservation` (com `expires_at`) ao reservar.
- [x] `release_expired_reservations` (`worker.py:187`) devolve `reserved_quantity` em pedidos
      `pending_payment` expirados.
- [x] Teste: pedido PIX criado e não pago → após expiração, `reserved_quantity` volta ao valor
      original.

### 3. Ligar PIX + cartão + boleto reais (both day one)
- [x] Config por-loja de credenciais (Stripe + Mercado Pago) via `admin/integracoes`, persistidas em DB (não `.env`).
- [x] Ambos webhook secrets configurados e verificação de assinatura ativa.
- [x] Factory resolve provider real por loja; `fake` só em dev/test (já barrado por `production_checks`).
- [x] Teste por trilho determinístico (stub): PIX/cartão/boleto → checkout → reserva → webhook `approved` → pedido `paid` + reserva consumida (`tests/integration/test_money_path_rails.py`, 4/4). Sandbox real depende de creds externas (documentado).

### 4. Secrets & config
- [x] Remover defaults de `.env`/`docker-compose.yml` (POSTGRES_PASSWORD, MINIO, MEILI, Grafana):
      compose usa sintaxe required `${VAR:?...}`, `.env` é git-ignored, `*.example` só placeholders.
- [x] `PAYMENT_PROVIDER` real; fluxo de secrets documentado em `docs/SECRETS.md`.
- [x] `production_checks` cobre os novos requisitos (chaves + webhook secrets presentes).

## Arquivos-alvo
- `apps/api/src/infrastructure/queue/worker.py`
- `apps/api/src/api/v1/customer/checkout.py`
- `apps/api/src/infrastructure/payments/factory.py`, `stripe_checkout.py`, `mercado_pago.py`
- `apps/api/src/api/v1/webhooks/stripe.py`, `payment.py`
- `apps/api/src/core/config.py`, `core/production_checks.py`
- `.env`, `docker-compose.yml`

## Quality Gate
- [x] Transação em **cada** trilho (PIX, cartão, boleto) → pedido vira `paid` via webhook
      (stub determinístico `test_money_path_rails.py`; sandbox real depende de creds — ver `docs/SECRETS.md`).
- [x] Email de confirmação de pedido **chega** (Mailpit/SMTP) — `test_order_email_mailpit.py`.
- [x] Pedido PIX não pago → estoque liberado após expiração (sem leak).
- [x] `pytest` dos testes de checkout/webhook/worker verdes — suíte completa **204 passed**.
- [x] E2E storefront (Playwright) verde — **22/22** (checkout PIX/Stripe, carrinho, conta cliente).

## Resumo do comparativo

- Entregue no branch: outbox race, stock leak, provider real por loja, webhook signature,
  configuração por loja e checks de produção.
- Ainda aberto para fechar a sprint: sandbox real dos 3 trilhos, confirmação de email e limpeza
  dos defaults de infraestrutura/config.
