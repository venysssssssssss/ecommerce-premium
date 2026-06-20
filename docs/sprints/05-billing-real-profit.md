# Sprint 05 — Billing → Lucro Real (monetização SaaS)

**Prioridade:** P0 para receita · **Duração:** ~1–2 semanas · **Depende de:** 01, 04

## Objetivo
Transformar o produto em **negócio que cobra**: trial converte, limites de plano são forçados,
falha de pagamento suspende, e o lojista faz upgrade sozinho. Sem isso não há lucro real.

## Escopo

### 1. Ciclo de assinatura
- [ ] Trial 20d → conversão paga forçada ao expirar; sem cartão → modo suspenso/limitado.
- [ ] Webhooks Stripe billing completos: `checkout.session.completed`, `invoice.paid`, `invoice.payment_failed`, `customer.subscription.updated/deleted` (idempotentes por event ID).

### 2. Gating de entitlement (o coração do lucro)
- [ ] Bloquear criação quando limite do plano atingido: `max_products`, `max_stores`, `max_users`, `max_orders_month`.
- [ ] Mensagem de upsell + CTA de upgrade no ponto do bloqueio.
- [ ] `check_entitlement` + `increment_usage` aplicados em todos os endpoints de criação relevantes.

### 3. Dunning & ciclo de vida
- [ ] `invoice.payment_failed` → período de graça → suspend; `invoice.paid` → reativa.
- [ ] Estados de conta (trial / active / past_due / suspended / canceled) refletidos no admin.

### 4. Self-serve
- [ ] Upgrade/downgrade de plano com proration; link do Stripe Billing Portal.
- [ ] Medidores de uso corretos (produtos/pedidos/usuários vs limite) + histórico de faturas.

### Nota de escopo
- NF-e / impostos BR: decisão à parte (provável fora deste sprint; registrar se entra).

## Arquivos-alvo
- `apps/api/src/api/v1/webhooks/stripe.py`, `api/v1/admin/billing.py`, `tenant.py`
- `apps/api/src/domain/billing/*`, `entitlements/*` (`check_entitlement`, `increment_usage`)
- Endpoints de criação: `admin/products.py`, `admin/users.py`, `tenant.py` (stores)
- `apps/admin/src/app/assinatura/page.tsx`

## Quality Gate
- [ ] Ciclo completo em sandbox Stripe: **assinar → cobrar → bater limite (bloqueio + upsell) → upgrade → simular falha (dunning → suspend) → pagar (reativa)**.
- [ ] Criar além do limite do plano é **bloqueado** com mensagem clara.
- [ ] Billing portal abre e altera plano com proration correta.
