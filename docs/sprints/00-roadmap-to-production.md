# 00 — Roadmap to Production & Profit

> Índice mestre das sprints até 100% pronto para produção e **lucro real**.
> Estratégia aprovada: **Full completion first** · Pagamentos: **PIX + cartão + boleto day one**.

## Produto

**FastShopping / Motor de Vendas Brasil** — SaaS multi-tenant de e-commerce para PMEs
brasileiras. WhatsApp-first, PIX-first. "Loja online em 15 min, bonita como marca grande,
simples como WhatsApp." Receita = **assinatura mensal por lojista** (trial 20d → Growth/Pro/
Enterprise), com entitlements por plano (`max_products`, `max_stores`, `max_users`,
`max_orders_month`).

## Estado real verificado (2026-06-20)

Auditoria via 3 agentes Explore + verificação direta. Achado central: **o código está à frente
das sprint docs.** O que docs antigos marcam "pendente" (admin polish, vitrine, billing) já
existe em código.

| Área | Estado |
|------|--------|
| Admin (`apps/admin`) | ~37 rotas, maioria implementadas com API real + forms + Zod. Faltam polish e edge-cases, não estrutura. |
| Storefront (`apps/storefront`) | Vitrine Editorial 100%. Só template Editorial wired; Hangar/Obra/Bossa = presets não ligados. |
| API (`apps/api`) | Endpoints completos. Money path real (Stripe + Mercado Pago + fake). Webhooks assinados + idempotentes. |
| Infra | docker-compose prod-grade, Alembic 16 migrations, Arq worker, Redis, observabilidade. **K8s = stubs.** |

### Correções à auditoria (verificadas em código)
1. **Notificações existem e estão wired** (`worker.py:82 process_notifications`). Bug real =
   `process_outbox_events` (stub genérico) marca eventos pending como `processed` e **faminta**
   o handler de notificação (race de cron).
2. **Stock não vaza em falha de pagamento** (raise antes do commit → rollback). Vaza sim em
   **pedidos PIX/boleto expirados não pagos**: reservam `InventoryLevel.reserved_quantity` sem
   linha `StockReservation`, então `release_expired_reservations` não libera.

### Bloqueadores P0 de receita
- `.env` com `PAYMENT_PROVIDER=fake`, sem chaves reais nem webhook secrets.
- Outbox race + stock leak de PIX expirado.
- Frete sempre 0 (sem transportadora).
- Meilisearch sem reindex em tempo real.
- Entitlement gating + dunning não forçados end-to-end (necessário para lucro).

## As 8 sprints

| # | Sprint | Foco | Gate principal |
|---|--------|------|----------------|
| [01](01-money-path-go-live.md) | Money Path Hardening & Payment Go-Live | P0 correção + ligar PIX/cartão/boleto | Transação sandbox real → `paid` → email |
| [02](02-notifications-shipping-search.md) | Notificações, Frete real & Busca | Despacho, transportadora, reindex | Frete real no checkout; produto buscável na hora |
| [03](03-storefront-multitemplate.md) | Storefront Multi-Template | Hangar/Obra/Bossa + seeds 3 lojas | 3 lojas navegáveis, templates distintos |
| [04](04-admin-production-polish.md) | Admin Production Polish | SMTP, RMA, domínio, segmentos | Cada fluxo admin com E2E verde |
| [05](05-billing-real-profit.md) | Billing → Lucro Real | Gating, dunning, self-serve | Ciclo assinar→cobrar→limite→dunning |
| [06](06-storefront-advanced-conversion.md) | Storefront Avançado & Conversão | Reviews, SEO, LGPD, campanhas | Review + auditoria SEO + campanha |
| [07](07-performance-a11y-qa-e2e.md) | Performance, A11y, QA & E2E | Lighthouse, E2E full, i18n | CI todo verde, Lighthouse ≥90 |
| [08](08-production-infra-golive.md) | Infra de Produção & Go-Live | K8s HA, observabilidade, deploy | Produção no ar, loja real faturando |

## Dependências
```
01 ─→ 02 ─→ 03 ─→ 04 ─→ 05 ─→ 06 ─→ 07 ─→ 08
(money) (compl.) (templ.) (admin) (billing) (conv.) (qa)  (golive)
```
01 é a mais crítica e a primeira a executar. 07 e 08 são finais (gates de qualidade + deploy).

## Mapa para docs legados (`docs/sprint/`)
- 01/02 ⊃ `10-...` Fases 1–4 + S11 weeks 2.
- 03 ⊃ `vitrine-editorial-multitenant.md`.
- 04 ⊃ `sprint-admin-polish.md` + 10-Fase 3.
- 05 ⊃ billing de `sprint-multitenant-polish-tour.md` É3.
- 06 ⊃ 10-Fase 6 + S11 campanhas.
- 07/08 ⊃ 10-Fase 7 + `sprint-auth-experience.md` É7 + Multi-tenant É7/É8.

## Definition of Done global
Cada sprint só fecha com seu **Gate** provado (transação real, E2E verde, Lighthouse, ciclo de
billing). "Done = working", não "done = código escrito".
