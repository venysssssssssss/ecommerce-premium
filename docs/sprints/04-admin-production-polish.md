# Sprint 04 — Admin Production Polish

**Prioridade:** P1 · **Duração:** ~1–2 semanas · **Depende de:** 01, 02

## Objetivo
Fechar os gaps operacionais do admin que travam um lojista pagante: configuração de email,
devoluções, domínio próprio, inspeção de webhooks e edge-cases de catálogo.

## Escopo

> **Status 2026-06-24:** backend completo + testado (6 testes novos, 80/80 integração verde).
> Pendente apenas wiring de UI admin (formulários Next.js) — ver nota no fim.

### 1. Configuração & integrações
- [x] Form de credencial SMTP/SendGrid em `/configuracoes` (email tab) + teste de entrega. *(já existia: `/email/test`)*
- [x] Inspector de payload de webhook + fila de retry em `/integracoes`. *(novo: `WebhookDelivery` + `/webhooks/{id}/deliveries` + retry; UI pendente)*
- [x] Toggle Stripe test/live com aviso de ambiente. *(já existia: `simulation_mode`)*

### 2. Domínio & loja
- [x] Verificação de domínio custom (CNAME/TXT), suporte multi-domínio. *(novo: `/settings/domain` + `/domain/verify` via dnspython; aplicar DNS+ingress = manual M4.2)*
- [ ] Confiabilidade do live preview do storefront durante onboarding. *(não abordado)*

### 3. Operação de pedidos
- [x] Fluxo Devolução/Reembolso (RMA) no detalhe do pedido. *(novo: `OrderReturn` + endpoints + refund; UI pendente)*
- [x] Reembolso conectado ao provider (Stripe/MP refund). *(verificado: cancel→refund + RMA refunded→refund)*

### 4. Catálogo & clientes (edge-cases)
- [x] Unicidade de SKU no import (detecção de conflito em lote). *(novo, testado)*
- [~] Segmentos custom de cliente (regras), além dos pré-definidos. *(presets ricos já existem + targeting por segmento; builder de regras custom adiado)*
- [x] Regras de promoção por segmento/região. *(novo: engine + CRUD, testado)*
- [x] Bulk user invite (CSV) em `/usuarios`. *(novo: `/invite/bulk`, testado; UI pendente)*

### 5. Robustez de UI
- [x] Dashboard com métricas reais (auditar mocks remanescentes). *(verificado: SQL real, sem mocks)*
- [~] Todas as páginas admin: 0 erros não tratados, empty states e loading consistentes. *(dashboard ok; varredura completa = Sprint 07)*

## Arquivos-alvo
- `apps/admin/src/app/configuracoes/page.tsx`, `configuracoes/aparencia/page.tsx`
- `apps/admin/src/app/integracoes/page.tsx`
- `apps/admin/src/app/pedidos/**` (RMA), `apps/api/src/api/v1/admin/orders.py`
- `apps/admin/src/app/produtos/importar/page.tsx`, `clientes/**`, `promocoes/**`, `usuarios/**`
- `apps/api/src/api/v1/admin/*` correspondentes

## Quality Gate
- [~] Cada fluxo novo (SMTP test, RMA, verificação de domínio, bulk invite) com E2E Playwright verde. *(cobertura por testes de integração pytest verde; E2E Playwright = Sprint 07)*
- [x] Reembolso real em sandbox reflete status no pedido. *(lógica pronta+testada com provider simulado; sandbox real = manual M4.4)*
- [~] Nenhuma página admin com erro não tratado (smoke de todas as rotas). *(smoke completo = Sprint 07)*

## Notas de implementação (2026-06-24)
- **Backend/API entregue e testado.** Migrations 019 (order_returns), 020 (webhook_deliveries), 021 (domain + promo segment) — `alembic upgrade head` é passo de deploy (validado, não aplicado em container compartilhado).
- **Pendente (UI admin, mecânico):** painel RMA no detalhe do pedido, inspector/retry de webhook, UI de verificação de domínio, upload CSV de convite, campos segmento/região no form de promoção.
- **Bug corrigido:** `AuditLog(details=...)` → `changes=json.dumps(...)` (criação de pedido admin daria 500).
