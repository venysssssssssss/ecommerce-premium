# Admin SaaS — Deploy Runbook

## Pré-requisitos

- PostgreSQL, Redis, MinIO, Meilisearch (docker compose)
- Variáveis Stripe configuradas
- Migração `005_saas_billing` aplicada

## Variáveis de ambiente

### API (`.env`)

```
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
STRIPE_PRICE_STARTER=price_...
STRIPE_PRICE_PRO=price_...
STRIPE_PRICE_PREMIUM=price_...
ADMIN_APP_URL=https://admin.seudominio.com/admin
```

### Admin (`apps/admin/.env`)

```
NEXT_PUBLIC_API_URL=https://api.seudominio.com/api/v1
ADMIN_BASE_URL=https://admin.seudominio.com/admin
```

## Deploy

1. `alembic upgrade head` na API
2. Build admin: `cd apps/admin && npm run build`
3. Start API + admin (porta 3001, basePath `/admin`)
4. Configurar webhook Stripe: `POST https://api.../api/v1/webhooks/stripe`

## Smoke test (30 min)

1. Login owner → dashboard carrega
2. Store switcher troca loja
3. Criar produto → lista atualiza
4. Convidar usuário editor → login → RBAC ok
5. Stripe checkout test mode → plano atualiza
6. Webhook test via Stripe CLI
7. Logout → login → sessão válida

## Rollback

1. Reverter deploy frontend/API
2. `alembic downgrade -1` se migração problemática
3. Rotacionar `STRIPE_WEBHOOK_SECRET` se comprometido
