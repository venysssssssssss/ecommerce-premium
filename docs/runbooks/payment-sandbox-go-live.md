# Payment Sandbox Go-Live

## Prerequisites

- Public HTTPS API URL for webhook delivery.
- Store UUID from `GET /api/v1/admin/settings`.
- Stripe test account and Mercado Pago test application.
- Local `.env` populated from `.env.example`; never commit real credentials.

## Store Configuration

Configure credentials in Admin > Integracoes. Secrets are encrypted in `Store.settings` and
returned only as `********`.

| Method | Provider | Required values |
|---|---|---|
| Card | Stripe | Secret key and webhook signing secret |
| PIX | Mercado Pago | Access token and webhook signing secret |
| Boleto | Mercado Pago | Access token and webhook signing secret |

Webhook endpoints:

```text
POST https://API_HOST/api/v1/webhooks/payment/stripe/STORE_UUID
POST https://API_HOST/api/v1/webhooks/payment/mercado_pago/STORE_UUID
```

Keep the SaaS billing endpoint separate:

```text
POST https://API_HOST/api/v1/webhooks/stripe
```

## Validation

1. Create one card, PIX, and boleto checkout using provider test credentials.
2. Confirm each webhook is accepted only with a valid signature.
3. Confirm `order_payments.provider` matches the provider and order status becomes `paid`.
4. Confirm approved payment consumes stock: both `quantity` and `reserved_quantity` decrease.
5. Let one PIX expire and run `release_expired_reservations`; only `reserved_quantity` decreases.
6. Confirm `order_created` email arrives in Mailpit or configured SMTP.
7. Save provider request IDs, order IDs, webhook responses, and inventory values as gate evidence.

## Automated Checks

```bash
apps/api/.venv/bin/alembic upgrade head
apps/api/.venv/bin/pytest -q \
  apps/api/src/tests/unit/test_worker_money_path.py \
  apps/api/src/tests/integration/test_checkout_stock_reservations.py \
  apps/api/src/tests/integration/test_assisted_sales.py \
  apps/api/src/tests/integration/test_stripe_webhook.py
npm run typecheck --workspace @fastshopping/admin
npm test --workspace @fastshopping/admin -- --run
```

Do not close Sprint 01 while any real provider path lacks webhook, stock, or email evidence.
