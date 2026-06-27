# Correcoes visuais do admin - 2026-06-25

## Contexto

Correcoes aplicadas no admin em `http://127.0.0.1:3001/admin` para resolver problemas visuais e de responsividade reportados no dashboard, sidebar, buscas, notificacoes e tutorial guiado.

## Correcoes aplicadas

- Ajuste de login/admin na porta `3001`, incluindo variaveis de CORS e URLs do admin/storefront em `.env.example` e `docker-compose.yml`.
- Remocao da tag do plano ao lado da logo na sidebar.
- Reposicionamento da notificacao de email nao confirmado para uma area alinhada ao conteudo, abaixo do topo, com melhor espacamento e comportamento responsivo.
- Ajuste dos pop-ups do tutorial para respeitar o tamanho da tela em desktop e mobile.
- Mudanca no auto-start do tutorial: os pop-ups automaticos aparecem apenas uma vez por tour e nao voltam a cada atualizacao da pagina.
- Correcao de inputs com icone de lupa para evitar sobreposicao entre icone e texto.
- Melhoria visual do grafico/lista de top produtos do dashboard, substituindo o grafico anterior por ranking responsivo com barras proporcionais.
- Ajuste responsivo do botao de comparar no bloco de receita dos ultimos 90 dias.
- Ajuste visual da tag de plano usada no topo, mantendo a remocao da tag da sidebar.

## Arquivos principais alterados

- `apps/admin/src/components/layout/Sidebar.tsx`
- `apps/admin/src/components/layout/AuthWrapper.tsx`
- `apps/admin/src/components/layout/EmailVerificationBanner.tsx`
- `apps/admin/src/components/layout/TenantBadge.tsx`
- `apps/admin/src/components/tour/TourProvider.tsx`
- `apps/admin/src/components/tour/TourStep.tsx`
- `apps/admin/src/components/dashboard/RevenueChart.tsx`
- `apps/admin/src/app/page.tsx`
- `apps/admin/src/app/globals.css`
- Paginas com busca em `apps/admin/src/app/*/page.tsx`
- `apps/admin/tests/responsive-contracts.test.ts`
- `apps/admin/tests/tour-step-responsive.test.tsx`
- `apps/admin/e2e/12-guided-tour.spec.ts`

## Validacao executada

Comandos executados com sucesso:

```bash
rtk npm run test --workspace @fastshopping/admin -- tests/responsive-contracts.test.ts tests/sidebar-permissions.test.ts
rtk npm run typecheck --workspace @fastshopping/admin
rtk docker compose up -d --build --no-deps admin
rtk docker compose ps admin
rtk curl -sS -I http://127.0.0.1:3001/admin
```

Resultado:

- Testes de contrato responsivo e sidebar passaram.
- Typecheck do admin passou.
- Container `thuram-admin` subiu como `healthy`.
- `http://127.0.0.1:3001/admin` respondeu `200 OK`.

## Observacao

O teste E2E do Playwright foi atualizado, mas nao foi executado localmente porque o Chromium do Playwright nao esta disponivel para `ubuntu26.04-x64` neste ambiente.
