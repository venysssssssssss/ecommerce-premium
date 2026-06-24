# Sprint 05 — Billing → Lucro Real (monetização SaaS)

**Prioridade:** P0 para receita · **Duração:** ~1–2 semanas · **Depende de:** 01, 04

## Objetivo
Transformar o produto em **negócio que cobra**: trial converte, limites de plano são forçados,
falha de pagamento suspende, e o lojista faz upgrade sozinho. Sem isso não há lucro real.

## Escopo

> **Status 2026-06-24:** maioria já existia; gap real = **dunning com dentes** (suspensão),
> implementado + testado. NF-e fora de escopo (ver M5.5). Falta wiring de UI de upsell.

### 1. Ciclo de assinatura
- [x] Trial 20d → conversão paga forçada ao expirar; sem cartão → modo suspenso/limitado. *(novo: job `suspend_overdue_accounts` + bloqueio no entitlement gate)*
- [x] Webhooks Stripe billing completos: `checkout.session.completed`, `invoice.paid`, `invoice.payment_failed`, `customer.subscription.updated/deleted` (idempotentes por event ID). *(já existia; idempotência Redis 48h — teste flaky corrigido)*

### 2. Gating de entitlement (o coração do lucro)
- [x] Bloquear criação quando limite do plano atingido: `max_products`, `max_stores`, `max_users`, `max_orders_month`. *(já existia)*
- [x] Mensagem de upsell + CTA de upgrade no ponto do bloqueio. *(backend: `LIMIT_REACHED`/`ACCOUNT_SUSPENDED` com mensagem; CTA UI pendente)*
- [x] `check_entitlement` + `increment_usage` aplicados em todos os endpoints de criação relevantes. *(verificado: products/users/stores/orders admin + checkout)*

### 3. Dunning & ciclo de vida
- [x] `invoice.payment_failed` → período de graça → suspend; `invoice.paid` → reativa. *(novo: graça 7d → `suspended`; reativação já existia)*
- [x] Estados de conta (trial / active / past_due / suspended / canceled) refletidos no admin. *(status existe; `suspended` agora setado pelo job)*

### 4. Self-serve
- [x] Upgrade/downgrade de plano com proration; link do Stripe Billing Portal. *(já existia: `/billing/portal`)*
- [x] Medidores de uso corretos (produtos/pedidos/usuários vs limite) + histórico de faturas. *(já existia: `usage.py` + `/billing/invoices`)*

### Nota de escopo
- [x] NF-e / impostos BR: **fora deste sprint** (decisão registrada em `MANUAL-INTERVENTIONS.md` M5.5).

## Arquivos-alvo
- `apps/api/src/api/v1/webhooks/stripe.py`, `api/v1/admin/billing.py`, `tenant.py`
- `apps/api/src/domain/billing/*`, `entitlements/*` (`check_entitlement`, `increment_usage`)
- Endpoints de criação: `admin/products.py`, `admin/users.py`, `tenant.py` (stores)
- `apps/admin/src/app/assinatura/page.tsx`

## Quality Gate
- [~] Ciclo completo em sandbox Stripe: **assinar → cobrar → bater limite (bloqueio + upsell) → upgrade → simular falha (dunning → suspend) → pagar (reativa)**. *(cada etapa coberta por teste de integração; sandbox Stripe real = manual M5.4)*
- [x] Criar além do limite do plano é **bloqueado** com mensagem clara. *(testado: `LIMIT_REACHED` + `ACCOUNT_SUSPENDED`)*
- [x] Billing portal abre e altera plano com proration correta. *(endpoint pronto; proration configurada no Dashboard = manual M5.3)*

## Notas de implementação (2026-06-24)
- **Novo:** `domain/billing.py::suspend_overdue_accounts` (cron worker 02:00) + `entitlements.account_block_reason` (graça `BILLING_GRACE_DAYS=7`) + bloqueio no `check_entitlement`. Testado em `test_billing_dunning.py`.
- **Corrigido:** `test_stripe_webhook` flaky (event IDs estáticos colidiam com idempotência Redis) → IDs únicos por execução.
- **Pendente (UI):** banner/CTA de upgrade no ponto de bloqueio; selo de estado `suspended` no admin.
