# FastShopping — Session Context

# FastShopping — Session Context

## Current Task
Landing marketing (`apps/marketing`, :3020) finalizada: globals.css completo com design system da marca + motion (reveal, gráfico desenhando, chips flutuando, chaos drift, reveal on-scroll). Flakes de e2e eliminados: toast "Dados atualizados" (race de hidratação no ProfileSettings) e hang local de 40-60s em POST /admin/products (DNS de hostnames docker do .env na API host-mode do Playwright).

## Key Decisions
- ProfileSettings: botão "Salvar dados" desabilitado até `customer-profile` hidratar — submit com `name=''` era bloqueado silenciosamente pela validação nativa (nome do header vem do auth store, não da query; por isso a corrida).
- Playwright webServer da API força `MEILI_HOST/REDIS_*`=localhost (env vence .env): sem container falha rápido (fail-open), com container funciona de verdade. CI não muda (não tem .env).
- flows-remaining "advance by admin" tem timeout marginal de 30s em dev frio (passa com 90s); pré-existente, CI tem retries=2 — não mexido.

## Next Steps
- Checkout real Stripe/Mercado Pago quando houver conta (FakePaymentProvider cobre demo).
- Rodar `make seed` regularmente: imagens fazem download de picsum (~1min).
- Sprint 13 ou nova prioridade do roadmap (docs/plans).
