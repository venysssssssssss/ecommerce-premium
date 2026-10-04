# Product Map — FastShopping (verdade verificada no código)

| Capacidade | Status | Evidência |
|---|---|---|
| Planos Starter R$89 / Growth R$249 / Scale R$599, taxas 2%/1%/0,5% | IMPLEMENTED | `apps/api/src/domain/plans.py` (DEFAULT_PLAN_DEFINITIONS) |
| Trial 20 dias caindo no Growth | IMPLEMENTED | `apps/api/src/domain/plans.py` (TRIAL_DAYS=20, ensure_trial_subscription→growth) |
| Admin: dashboard KPIs, funil, cohort, ABC, receita, pedidos recentes | IMPLEMENTED | `apps/admin/src/app/page.tsx` + `components/dashboard/*` |
| Insights acionáveis ("pedido pago aguardando envio", "estoque parado", "produto campeão") | IMPLEMENTED | GrowthActions/dashboard; copy usada na landing |
| Pedidos, Produtos, Estoque, Clientes, Categorias, Marcas, Cupons, Promoções, Carrinhos | IMPLEMENTED | rotas `apps/admin/src/app/{pedidos,produtos,estoque,clientes,categorias,marcas,cupons,promocoes,carrinhos}` |
| Relatórios, Mensagens, Notificações, Integrações, Assinatura, Auditoria, Usuários | IMPLEMENTED | rotas `apps/admin/src/app/{relatorios,mensagens,notificacoes,integracoes,assinatura,auditoria,usuarios}` |
| Storefront com presets reais Hangar (dark tech), Obra (industrial), Bossa (editorial creme), Editorial | IMPLEMENTED | `packages/ui/src/themes/presets.ts`; templates `frontend-design/shop-templates/*.html` |
| Checkout PIX/cartão/boleto via Stripe/Mercado Pago (conta do lojista) | CONFIGURATION-DEPENDENT | storefront/checkout; FakePaymentProvider no demo |
| Onboarding: dados → template → tema → produtos → no ar | IMPLEMENTED | `apps/admin/src/app/onboarding`, e2e 07 |
| Depoimentos/cases de clientes | NÃO EXISTE | nunca fabricar prova social |

Marca (fonte da verdade): `frontend-design/shop-templates/assets/brand.css` + `packages/ui/src/brand/fastshopping.ts` — Ink #0A0A0B escala neutra, verde-sinal #00E599 (ação), Bricolage Grotesque + Hanken Grotesk + JetBrains Mono, logo 3 barras skewX -13° (`packages/ui/src/brand/Logo.tsx`).
