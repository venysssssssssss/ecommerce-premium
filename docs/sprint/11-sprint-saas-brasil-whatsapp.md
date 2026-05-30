# Sprint 11 — Motor de Vendas Brasil: SaaS WhatsApp-first para Pequeno/Médio Empresário

> **Data:** 2026-05-30  
> **Horizonte:** 4 semanas  
> **ICP escolhido:** loja física + WhatsApp/Instagram que quer vender online sem virar “empresa de tecnologia”  
> **Entrega:** plano de sprint para estabilizar golden paths, ativar WhatsApp-first commerce, criar motor de crescimento SMB e preparar demo comercial.

---

## 1. Tese, Estratégia e Critério de Excelência

### Contexto de mercado

Brasil tem momento bom para SaaS de comércio SMB:

- Pequenos negócios seguem abrindo em volume recorde: mais de **1,033 milhão** de formalizações em janeiro/fevereiro de 2026; pequenos negócios foram **97,3%** dos cadastros de PJ no período. Agência Brasil/Sebrae também apontam pequenos negócios como responsáveis por mais de **80%** do saldo de contratações em 2025. ([agenciabrasil.ebc.com.br](https://agenciabrasil.ebc.com.br/economia/noticia/2026-03/abertura-de-pequenos-negocios-bate-recorde-em-2026))
- Digitalização virou base, não luxo: Sebrae aponta **76%** usando computadores, **47%** usando aplicativos/softwares integrativos e **98%** com acesso à internet. ([agenciasebrae.com.br](https://agenciasebrae.com.br/inovacao-e-tecnologia/digitalizacao-recorde-pequenos-negocios-no-brasil-atingem-nivel-historico-em-2025/))
- E-commerce segue grande: Abiacom projeta **R$ 258,9 bi** em 2026, **460,9 mi** de pedidos e **97,1 mi** de compradores. ([dcomercio.com.br](https://www.dcomercio.com.br/publicacao/s/abiacom-e-commerce-projeta-faturamento-de-r-260-bilhoes-em-2026))
- Pix é infraestrutura nacional de venda: no 2º semestre de 2025, Pix representou **29%** dos pagamentos de varejo, com crescimento de **21,6%**; 99% processado em ~0,449s. ([cnnbrasil.com.br](https://www.cnnbrasil.com.br/economia/macroeconomia/transacoes-via-pix-no-varejo-superam-transferencias-entre-pessoas-fisicas/))
- Governo e ecossistema empurram MPMEs para marketplaces/plataformas digitais, inclusive com programas 2025-2030. ([gov.br](https://www.gov.br/memp/pt-br/acesso-a-informacao/acoes-e-programas/pequenos-negocios-em-marketplaces))

### Tese vencedora

Não competir só como “mais um construtor de loja”. Competir como:

> **Sistema operacional de vendas do pequeno empresário brasileiro: loja online premium + WhatsApp comercial + Pix + catálogo + automação simples + painel que diz o que fazer hoje.**

### Promessa de produto

**“Sua loja vendendo online em 15 minutos, bonita como marca grande, simples como WhatsApp, com Pix, catálogo, pedido, cliente e campanha em um painel só.”**

### Diferenciação

| Dor do cliente | Produto responde com |
|---|---|
| “Vendo pelo WhatsApp, mas me perco nos pedidos” | Inbox/atalhos WhatsApp + carrinho compartilhável + pedido rastreável |
| “Marketplace cobra caro e não tenho marca” | Storefront premium + SEO + domínio próprio + dados próprios |
| “Nuvemshop/Shopify parecem complexos” | Onboarding guiado + checklist + ações recomendadas |
| “Não sei fazer campanha” | Motor de campanhas prontas: Pix relâmpago, estoque parado, recompra |
| “Não sei se minha loja está indo bem” | Command Center com métricas simples e próxima ação |
| “Tenho medo de mexer e quebrar” | E2E, preview, rollback visual, estados claros |

---

## 2. Estado Atual do Projeto

Repo já tem base forte:

- Stack: FastAPI + PostgreSQL + Redis + Next.js admin/storefront.
- Admin com produtos, pedidos, estoque, clientes, cupons, promoções, reviews, integrações, billing, onboarding.
- Storefront com home, PLP, PDP, carrinho, checkout, pedido, favoritos, conta, login/cadastro.
- Payments: MercadoPago/PIX/boleto e Stripe já existem.
- Design: templates Hangar/Obra/Bossa + customizer.
- Multi-tenant, RBAC, LGPD/admin audit já existem.

### Gaps encontrados

Último `test-results/.last-run.json` mostra storefront E2E falhando:

1. Produto criado via admin/API não aparece no storefront: PDP retorna “Produto não encontrado”.
2. Cadastro cliente retorna “Erro na requisição” e não navega para `/minha-conta`.
3. Fluxo PIX mobile falha junto do produto não encontrado.
4. Stripe redirect falha porque produto base não carrega.

### Implicação

Antes de nova feature: **estabilizar golden paths.** Produto “inigualável” não tolera demo quebrada.

---

## 3. Objetivos da Sprint

### North Star da sprint

**Ativar venda real para loja física + WhatsApp: do cadastro do lojista ao primeiro pedido Pix, com campanha e atendimento guiado.**

### Métricas de sucesso

| Métrica | Meta sprint |
|---|---:|
| Tempo onboarding lojista até loja publicável | ≤ 15 min |
| Golden path E2E lojista → produto → storefront → carrinho → Pix | 100% verde desktop/mobile |
| Cadastro cliente + pedido + conta | 100% verde |
| Lighthouse storefront home/PDP/checkout | ≥ 90 performance/a11y/SEO |
| Admin critical pages sem blank/error unhandled | 0 |
| Abandono de carrinho com link WhatsApp | funcional e testado |
| Campanha Pix relâmpago criada em admin | ≤ 3 cliques |
| Demo stores navegáveis | 3 verticais |

### Definition of Done geral

- Tests primeiro ou junto da feature.
- API unit/integration para contrato novo.
- Vitest para lógica UI.
- Playwright para jornada crítica.
- Typecheck/build verdes.
- E2E desktop + mobile verdes.
- Sem localStorage como fonte de verdade para dados SaaS críticos.
- Sem dado cross-tenant.
- Sem ação destrutiva sem confirmação.
- Logs estruturados nos fluxos de checkout, payment, webhook, onboarding.
- Docs atualizados.

---

## 4. Sprint Backlog — 4 Semanas

## Semana 1 — Confiabilidade e Golden Paths

**Objetivo:** eliminar falhas atuais e criar base confiável para vender.

### S11.1 — Fix E2E produto criado → storefront

**Problema:** E2E cria produto, mas PDP pública mostra “Produto não encontrado”.

**Hipóteses a validar:**

- produto criado em store/tenant diferente do header usado no storefront;
- cache público não invalida;
- endpoint público filtra `status`, `store_id`, `slug` diferente;
- seed/test usa slug correto, mas Next fetch usa store slug default diferente.

**Tasks**

- [x] Mapear contrato `POST /admin/products` → persistência `store_id`, `status`, `variants`, estoque.
- [x] Mapear `GET /public/products/{slug}` e dependência `X-Store-Slug`.
- [x] Ajustar teste para falhar com mensagem útil quando criação retornar não-201/erro.
- [x] Corrigir root cause: tenant/store/cache/slug.
- [x] Invalidar cache público após create/update/delete produto.
- [x] Adicionar integração API: produto criado no admin aparece no public catalog da mesma store.
- [x] Rodar Playwright `sprint4-storefront.spec.ts` desktop/mobile.

**AC**

- Produto criado via admin aparece na PLP e PDP públicas.
- PDP tem `h1` com nome correto.
- E2E PIX e Stripe avançam além do PDP.
- Cross-tenant continua bloqueado.

**Execução 2026-05-30**

- Corrigido backend para respeitar `stock_quantity` informado no create de produto.
- Corrigida resolução de estoque para usar localização escopada por loja, evitando reaproveitar localização de outra store.
- Corrigida invalidação de cache para `store.slug` real em vez de `settings.store_slug`.
- Adicionado teste de integração cobrindo create admin → public detail/list na mesma store, estoque e escopo de cache.
- Playwright produto → PDP → carrinho → checkout PIX passou em desktop/mobile; Stripe avançou além do PDP e falhou no seletor de método cartão, pendente em S11.3.


### S11.2 — Fix cadastro cliente e sessão storefront

**Problema:** `/cadastro` mostra “Erro na requisição”.

**Tasks**

- [x] Inspecionar `apps/storefront/src/app/cadastro/page.tsx`, API client e endpoint auth/register.
- [x] Validar payload esperado: nome, email, telefone, senha, store slug.
- [x] Corrigir API ou frontend, sem mascarar erro.
- [x] Persistir sessão customer via auth-store.
- [x] Redirecionar para `/minha-conta` somente após token salvo.
- [x] Adicionar teste Vitest para handler de cadastro.
- [x] Adicionar E2E: cadastro → minha conta → editar telefone.

**AC**

- Cadastro novo funciona.
- Email duplicado exibe erro específico.
- Senha fraca exibe erro específico.
- Sessão persiste após refresh.

**Execução 2026-05-30**

- Cadastro validado contra `POST /auth/register` via `auth-store`, com telefone no payload e token/user salvos antes do redirect.
- `api.ts` agora extrai mensagens de erro de `detail` string e arrays do FastAPI, evitando `[object Object]`/erro genérico em senha fraca.
- Adicionado Vitest para cadastro com sessão, email duplicado e senha fraca.
- Corrigido AddressBook para labels/placeholder esperados pelo E2E de conta.
- Playwright cadastro → `/minha-conta` → editar telefone → endereço passou em Chromium com servidor local.


### S11.3 — Checkout Pix/Stripe robusto

**Tasks**

- [x] Garantir cart id criado e persistido antes do checkout.
- [x] Garantir checkout start recebe dados cliente/endereço válidos.
- [x] Garantir payment method `pix|card|boleto|pickup` mapeia provider correto.
- [x] Adicionar timer Pix 30 min quando `expires_at` existir.
- [x] Garantir retorno Stripe redirect simulado/dev e real/prod com estados claros.
- [x] Adicionar idempotência por `Idempotency-Key` no complete checkout se ainda incompleta.
- [x] Testar duplo clique em “Pagar” sem pedido duplicado.

**AC**

- PIX: pedido criado, QR/copia-cola exibido, status pending.
- Stripe: redirect URL válido ou simulado em dev, sem tela quebrada.
- Duplo clique cria 1 pedido.
- Erro payment provider mostra retry seguro.

**Execução 2026-05-30**

- Frontend passou a enviar `Idempotency-Key` no complete checkout preservando `Content-Type` e `X-Store-Slug`.
- Backend agora retorna payload idempotente completo com dados de pagamento e store scope.
- Corrigido fallback de `shipping_method` sem sessão e mapeamento de pagamento: cartão normalizado para provider, retirada não chama gateway, fake boleto/cartão têm saídas específicas.
- PIX recebe `expires_at` de 30 min e storefront mostra contador quando presente.
- Playwright PIX passou em Chromium e mobile; Stripe/card passou em Chromium com redirect simulado local.
- Validação manual API: dois `complete` com mesmo `Idempotency-Key` retornaram o mesmo `order_id` com `idempotent=true`.


### S11.4 — Quality Gate Base

**Comandos esperados**

```bash
cd apps/api && . .venv/bin/activate && ruff check src/ && mypy src/ && pytest -v
cd apps/admin && npm run typecheck && npm run test
cd apps/storefront && npm run typecheck && npm run test
cd tests/e2e && npx playwright test
cd apps/admin && npx playwright test
```

**AC**

- Falhas atuais zeradas ou documentadas com bug aberto e bloqueador explícito.
- `test-results/.last-run.json` verde para storefront.
- Admin E2E segue verde.

**Execução 2026-05-30**

- [x] Storefront unit/type gate: `npm run test` passou com 22 testes e `npm run typecheck` passou.
- [x] Admin unit/type gate: `npm run typecheck` e `npm run test` passaram anteriormente nesta execução.
- [x] Storefront E2E crítico: `sprint4-storefront.spec.ts` passou em Chromium sequencial; PIX passou também em mobile; S11.5 WhatsApp passou em mobile.
- [x] API alterada: `ruff check` nos arquivos tocados passou; integrações S11.1/S11.5 passaram.
- [!] Bloqueador documentado: `ruff check src/` completo da API segue falhando em arquivos preexistentes fora do escopo imediato (ex.: settings/factory/imports/format).
- [!] Bloqueador documentado: Admin E2E completo não está verde; rodando contra container (`CI=1 ADMIN_BASE_URL=http://localhost:3001/admin npx playwright test`) falhou no login e fluxos dependentes permaneceram em `/admin/login`.

---

## Semana 2 — WhatsApp-first Commerce

**Objetivo:** transformar WhatsApp em canal de venda integrado, sem depender ainda de aprovação complexa da Cloud API.

### S11.5 — Carrinho compartilhável por WhatsApp

**Feature:** cliente ou lojista gera link de carrinho/pedido e manda no WhatsApp.

**UX**

- Botão “Enviar carrinho no WhatsApp” no carrinho.
- Botão “Comprar pelo WhatsApp” no PDP.
- Admin vê mensagem pronta por pedido.
- Mensagem inclui itens, total, link checkout, Pix se já gerado.

**Tasks**

- [x] Criar endpoint público seguro para snapshot de carrinho compartilhável.
- [x] Criar short token com expiração e store scope.
- [x] Adicionar CTA no PDP/carrinho.
- [x] Usar número WhatsApp do `store.settings`.
- [x] Encode `wa.me` com texto limpo em PT-BR.
- [x] Adicionar tracking `source=whatsapp`.
- [x] Testar mobile: abre link WhatsApp com mensagem correta.

**AC**

- Carrinho compartilhado reabre com itens corretos.
- Token expirado mostra estado “link expirado”.
- Link de outra store não vaza dados.
- CTA some se WhatsApp desativado.

**Execução 2026-05-30**

- Criada tabela/modelo `cart_share_tokens` com token curto, store scope, expiração, origem e snapshot JSON do carrinho.
- Criados endpoints `POST /public/carts/{cart_id}/share` e `GET /public/shared-carts/{token}` com proteção cross-store e retorno `410` para link expirado.
- Backend gera mensagem PT-BR e `wa.me` usando WhatsApp de `store.settings`; links usam `Origin`/`Referer` do storefront para não vazar host da API atrás do proxy.
- Storefront ganhou CTA no PDP com mensagem codificada e CTA no carrinho que gera token e abre WhatsApp; CTA some sem WhatsApp configurado.
- Criada rota `/carrinho/compartilhado/[token]` para reabrir carrinho, salvar sessão local e mostrar estado de link expirado.
- Seed padrão agora deixa WhatsApp habilitado para demo/local.
- Validação: `pytest apps/api/src/tests/integration/test_shared_carts.py -q` passou (3 testes), `npm run test` storefront passou (22 testes), `npm run typecheck` storefront passou, Playwright mobile `S11.5` passou.

### S11.6 — Pedido assistido no Admin

**Feature:** vendedor cria pedido manual durante conversa de WhatsApp.

**UX**

- Admin `/pedidos/novo` ou modal “Criar venda assistida”.
- Busca produto, adiciona item, escolhe cliente ou cria rápido.
- Gera link checkout ou Pix.
- Copia mensagem pronta.

**Tasks**

- [x] Reusar endpoint existente de criação de pedido admin se compatível.
- [x] Criar UI de venda assistida com autocomplete produto.
- [x] Criar cliente rápido: nome, telefone, email opcional.
- [x] Permitir retirada/local delivery/shipping básico.
- [x] Gerar pagamento Pix.
- [x] Logar evento `assisted_sale.created`.
- [x] Testar estoque/reserva.

**AC**

- Vendedor cria pedido em ≤ 90s.
- Cliente recebe link/pix.
- Estoque respeitado.
- Pedido aparece no dashboard e relatórios.

**Execução 2026-05-30**

- Criado endpoint `POST /admin/assisted-sales`, reaproveitando o domínio de pedidos e criando pedido `pending_payment` com pagamento Pix.
- O endpoint valida variação dentro da store, respeita estoque com lock e incrementa `reserved_quantity` ao criar a venda.
- Resposta retorna `pix_code`, `payment_link`, mensagem pronta e `whatsapp_url` para o telefone do cliente.
- Evento estruturado `assisted_sale.created` é logado como `commerce_event` com `store_id`, `tenant_id`, `order_id` e total.
- Criada UI `/pedidos/novo` com busca/autocomplete de produto publicado, seleção de variação, cliente rápido, retirada/local delivery/endereço, resumo e botões copiar/abrir WhatsApp.
- Página de pedidos ganhou CTA “Venda assistida”.
- Validação: `pytest apps/api/src/tests/integration/test_assisted_sales.py -q` passou (2 testes), `ruff check` dos arquivos alterados passou, `npm run typecheck` admin passou, `npm run test` admin passou (279 testes), validação manual API criou pedido Pix com WhatsApp.

### S11.7 — Templates de mensagem comercial

**Feature:** biblioteca de mensagens prontas.

**Templates v1**

- produto recomendado;
- carrinho abandonado;
- pedido aguardando Pix;
- pedido pago;
- pedido pronto para retirada;
- promoção relâmpago;
- pós-venda/review.

**Tasks**

- [x] Adicionar tabela/config de message templates por store.
- [x] Variáveis permitidas: `customer_name`, `order_number`, `payment_link`, `pix_code`, `product_name`, `store_name`.
- [x] Preview no admin.
- [x] Botão copiar e abrir WhatsApp.
- [x] Sanitizar placeholders inválidos.
- [x] Testar render template.

**AC**

- Template renderiza sem `undefined`.
- Variável inválida gera erro amigável.
- Admin consegue editar e restaurar default.

**Execução 2026-05-30**

- Criada tabela/modelo `message_templates` com escopo por store e chave única por template.
- Criados defaults para produto recomendado, carrinho abandonado, Pix pendente, pedido pago, pronto para retirada, promoção relâmpago e pós-venda/review.
- Criados endpoints `GET/PATCH /admin/message-templates`, `POST /admin/message-templates/{key}/render` e `POST /admin/message-templates/{key}/restore`.
- Backend valida placeholders contra as variáveis permitidas e retorna erro 422 amigável para variável inválida.
- Criada tela admin `/mensagens` com editor, preview, salvar, restaurar, copiar e abrir WhatsApp; menu admin ganhou “Mensagens”.
- Validação: `pytest apps/api/src/tests/integration/test_message_templates.py -q` passou (2 testes), `ruff check` dos arquivos alterados passou, `npm run typecheck` admin passou e `npm run test` admin passou (279 testes).

### S11.8 — Consentimento e LGPD para WhatsApp

**Tasks**

- [x] Adicionar opt-in WhatsApp no checkout/cadastro.
- [x] Registrar origem, data/hora, IP/request id.
- [x] Adicionar opt-out no perfil.
- [x] Bloquear automações se sem consentimento.
- [x] Expor no admin perfil cliente.

**AC**

- Cliente controla consentimento.
- Campanhas só incluem opt-in.
- Export LGPD inclui consentimento.

**Execução 2026-05-30**

- Criado modelo/tabela `customer_consents` com escopo por store, canal, opt-in/opt-out, origem, IP, request id e timestamps.
- Cadastro storefront e checkout passam `whatsapp_opt_in`; backend grava consentimento com fonte `registration` ou `checkout`.
- Minha Conta ganhou controle de WhatsApp com opt-out/opt-in via `GET/PATCH /customer/whatsapp-consent`; perfil retorna `whatsapp_opt_in`.
- `NotificationService` bloqueia canal WhatsApp quando a automação não recebe consentimento explícito no contexto.
- Perfil admin de cliente mostra status, origem, request id e datas do consentimento WhatsApp.
- Export LGPD `/admin/lgpd/export` inclui `consent_history` com canal, status, origem, IP, request id e timestamps.
- Validação: `pytest apps/api/src/tests/integration/test_whatsapp_consent.py -q` passou (5 testes), `ruff check` dos arquivos backend alterados passou, `npm run test` storefront passou (23 testes), `npm run typecheck` storefront passou, `npm run typecheck` admin passou e `npm run test` admin passou (279 testes).

---

## Semana 3 — Motor de Crescimento SMB

**Objetivo:** dar ao lojista ações prontas que aumentam venda sem exigir marketing avançado.

### S11.9 — Command Center “O que fazer hoje”

**Feature:** dashboard orientado por ação, não só gráfico.

**Cards de ação v1**

- “5 produtos com estoque parado — criar promoção Pix”
- “3 carrinhos abandonados — chamar no WhatsApp”
- “2 reviews pendentes — responder agora”
- “Pedido pago aguardando envio”
- “Produto campeão — destacar na home”
- “Cliente sumido há 30 dias — enviar cupom”

**Tasks**

- [x] Criar endpoint `/admin/growth/actions`.
- [x] Calcular ações com queries determinísticas.
- [x] Adicionar severidade: `urgent|opportunity|info`.
- [x] Cada ação tem CTA direto.
- [x] Permitir marcar como concluída/ocultada.
- [x] Criar testes com dados seedados.

**AC**

- Dashboard mostra no máximo 7 ações.
- Cada card tem CTA funcional.
- Nada aparece se não houver dados.
- Cross-tenant seguro.

**Execução 2026-05-30**

- Criado modelo/tabela `admin_action_dismissals` e endpoints `GET /admin/growth/actions` e `PATCH /admin/growth/actions/{id}/dismiss`.
- Ações v1 calculadas por queries store-scoped: pedidos pagos aguardando envio, reviews pendentes, estoque parado, carrinhos abandonados, produto campeão e clientes inativos 30d.
- Cada ação retorna `severity`, impacto, motivo, contagem e CTA para rota admin existente; API limita resposta a 7 ações e remove concluídas/ocultadas.
- Dashboard admin ganhou Command Center “O que fazer hoje” com cards, CTA, botões “Concluir” e “Ocultar”; se não há ação, o bloco não aparece.
- Testes cobrem ações com dados seedados, dismiss/concluir e isolamento cross-tenant.
- Validação: `pytest apps/api/src/tests/integration/test_growth_actions.py -q` passou (2 testes), `ruff check` dos arquivos backend S11.9 passou, `npm run typecheck` admin passou e `npm run test` admin passou (279 testes).

### S11.10 — Campanha Pix Relâmpago

**Feature:** lojista cria oferta rápida em 3 cliques.

**Fluxo**

1. escolher produtos/coleção;
2. desconto;
3. duração;
4. gerar campanha + link + mensagem WhatsApp.

**Tasks**

- [x] Reusar promotion engine existente.
- [x] Adicionar tipo `flash_pix` com duração.
- [x] Aplicar desconto só se método pagamento Pix.
- [x] Mostrar contador no storefront.
- [x] Gerar link campanha.
- [x] Gerar mensagem WhatsApp.
- [x] Testar expiração automática.

**AC**

- Campanha expira sem intervenção.
- Desconto Pix não aplica em cartão/boleto.
- PDP/PLP mostram badge claro.
- Checkout mostra economia.

**Execução 2026-05-30**

- Criado endpoint `POST /admin/campaigns/flash-pix` que gera promoção `flash_pix` com produtos elegíveis, percentual, duração, link de campanha e mensagem WhatsApp.
- Tela admin `/promocoes` ganhou fluxo rápido “Pix Relâmpago” com seleção de produtos, desconto e duração.
- Catalog público retorna `flash_pix` ativo em PLP/home/PDP; storefront mostra badge “Pix -X%” e contador no PDP.
- Checkout aplica desconto `flash_pix` apenas quando o método é Pix; cartão/boleto mantêm total sem desconto Pix.
- Expiração é automática via `starts_at/ends_at` nas queries públicas e no cálculo de checkout.
- Validação: `pytest apps/api/src/tests/integration/test_flash_pix_campaigns.py -q` passou (3 testes), `ruff check` dos arquivos S11.10 passou, `npm run typecheck/test` storefront passaram (23 testes) e `npm run typecheck/test` admin passaram (279 testes).

### S11.11 — Recuperação de carrinho abandonado

**Feature:** listar carrinhos com intenção de compra e link WhatsApp.

**Tasks**

- [x] Definir abandonado: cart com item, sem order, atualizado há > 30 min.
- [x] Criar endpoint `/admin/carts/abandoned`.
- [x] Exibir cliente se logado ou telefone se checkout iniciou.
- [x] Criar CTA “Enviar WhatsApp”.
- [x] Marcar contato feito.
- [x] Não enviar se opt-out.
- [x] Testar filtros e privacidade.

**AC**

- Carrinhos aparecem corretamente.
- Não duplica contatos.
- Mensagem contém link para recuperar carrinho.
- Cliente opt-out não entra.

**Execução 2026-05-30**

- Criado endpoint `GET /admin/carts/abandoned` com filtro store-scoped para carrinhos com itens, atualizados há mais de 30 minutos, sem contato marcado e com opt-in WhatsApp ativo.
- Criado endpoint idempotente `PATCH /admin/carts/abandoned/{cart_id}/contacted` para marcar contato feito e evitar chamadas duplicadas.
- Admin ganhou página `/carrinhos/abandonados` com cliente/telefone do checkout, itens, total, mensagem pronta, CTA “Enviar WhatsApp”, copiar mensagem e marcar contato feito.
- Command Center agora aponta carrinhos abandonados para `/carrinhos/abandonados`.
- Validação: `pytest apps/api/src/tests/integration/test_abandoned_carts.py apps/api/src/tests/integration/test_growth_actions.py -q` passou (5 testes), `ruff check` dos arquivos S11.11 passou, `npm run typecheck` admin passou e `npm run test` admin passou (279 testes).

### S11.12 — CRM leve de clientes

**Feature:** segmentação prática para pequeno lojista.

**Segmentos v1**

- novos;
- recorrentes;
- VIP por gasto;
- inativos 30/60/90 dias;
- comprou categoria X;
- abandonou carrinho;
- opt-in WhatsApp.

**Tasks**

- [x] Adicionar endpoint `/admin/customers/segments`.
- [x] Adicionar filtros no admin clientes.
- [x] Exibir LTV, último pedido, pedidos totais.
- [x] Export CSV segmentado.
- [x] Criar ação “criar campanha para segmento”.
- [x] Testar agregações.

**AC**

- Segmento bate com dados de pedidos.
- Export respeita tenant.
- Admin não trava com lista vazia.

**Execução 2026-05-30**

- `GET /admin/customers/segments` retorna contagens store-scoped para novos, recorrentes, VIP, inativos 30/60/90, opt-in WhatsApp, carrinho abandonado e categorias compradas.
- `GET /admin/customers` ganhou filtros `segment` e `category_id`, mantendo LTV (`total_spent`), último pedido e total de pedidos por cliente.
- Admin `/clientes` ganhou cards/filtro de segmento, export CSV do recorte atual e CTA “Criar campanha” levando o segmento para `/promocoes`.
- Segmentos aceitam aliases `inactive_30d/60d/90d` para links antigos e o Command Center agora usa `inactive_30`.
- Validação: `pytest apps/api/src/tests/integration/test_customer_segments.py apps/api/src/tests/integration/test_growth_actions.py -q` passou (4 testes), `ruff check` dos arquivos S11.12 passou, `npm run typecheck/test/build` admin passou (279 testes no Vitest).

---

## Semana 4 — Experiência Inigualável, Observabilidade e Go-live

**Objetivo:** polir sensação premium, provar funcionamento e preparar demo comercial.

### S11.13 — UX premium: zero fricção

**Áreas**

- Onboarding lojista.
- Admin dashboard.
- Produto novo.
- Venda assistida.
- Checkout.
- Minha conta.
- Erros.

**Tasks**

- [x] Revisar loading/empty/error states nos fluxos críticos.
- [x] Padronizar linguagem: clara, brasileira, humana.
- [x] Adicionar “próximo passo” em todos empty states.
- [x] Remover termos técnicos do lojista.
- [x] Garantir mobile-first no storefront.
- [x] Garantir admin usável em notebook 1366px.
- [x] Adicionar skeletons onde houver layout shift.

**AC**

- Nenhuma página crítica mostra “undefined”, JSON cru ou erro genérico.
- Cada erro diz causa + ação.
- Checkout mobile sem overlay quebrando CTA.
- Admin principal navega sem scroll horizontal indevido.

**Execução 2026-05-30**

- Storefront ganhou `friendlyCommerceError` com testes para esconder erros técnicos de checkout/cadastro e orientar a próxima ação do cliente.
- Checkout passou a explicar carrinho expirado, falha no início do checkout e falha de pagamento com causa + ação; CTAs ficaram `flex-col` no mobile e `sm:flex-row` no desktop para evitar quebra/overlay.
- Cadastro ganhou subtítulo claro, erro humanizado e próximo passo para login/revisão de dados.
- Admin ganhou `friendlyAdminError` com testes e passou a esconder JSON cru/mensagens longas no error boundary e em carrinhos abandonados.
- As novas telas de clientes/carrinhos já têm skeletons/empty states com próximo passo e layout responsivo para notebook.
- Validação: `npm run test/typecheck/build` storefront passou (25 testes); `npm run test/typecheck/build` admin passou (281 testes). A primeira tentativa de typecheck admin falhou por concorrência com `next build` recriando `.next/types`; rerun isolado passou.

### S11.14 — Visual regression + Lighthouse + A11y

**Tasks**

- [x] Criar snapshots: home, PLP, PDP, cart, checkout para Hangar/Obra/Bossa.
- [x] Criar snapshots mobile 390px para PDP/checkout/home.
- [x] Rodar axe-core/Playwright a11y critical.
- [x] Lighthouse home/PDP/checkout.
- [x] Corrigir contraste, label, alt, focus trap.
- [x] Garantir `next/image` ou fallback otimizado.

**AC**

- Sem violação a11y crítica.
- Lighthouse ≥ 90 nas páginas alvo.
- Snapshots versionados ou baseline documentada.
- Design templates não regrediu.

**Execução 2026-05-30**

- Criado `tests/e2e/sprint11-visual-a11y.spec.ts` com baseline visual para Hangar/Obra/Bossa via `html[data-template]`.
- Cobertura desktop: home, PLP, PDP, carrinho e checkout. Cobertura mobile: home, PDP e checkout.
- Smoke a11y crítico em Playwright valida `alt`, nomes acessíveis para controles/botões/links e presença de `h1`; não foi usado `axe-core` porque a dependência não existia no repo.
- Corrigido `h1` em PLP e carrinho via `SectionHeader as="h1"`.
- Baseline documentada em `docs/qa/s11-visual-a11y-lighthouse.md`.
- Validação visual: `npx playwright test sprint11-visual-a11y.spec.ts --update-snapshots` e depois sem update passaram (`2 passed, 2 skipped`).
- Lighthouse desktop final: home 99/96/100, PDP 98/96/100 e checkout 99/100/63. Checkout performance/a11y passaram após skeleton estável, headings sequenciais, contraste e target-size; SEO segue 63 porque `robots.txt` bloqueia `/checkout/` por ser rota privada/transacional.
- Pendente antes de fechar o gate global: decisão de produto/SEO para rota privada de checkout (`robots.txt` mantém `/checkout/` fora de indexação, então Lighthouse SEO não atinge 90 nessa rota sem enfraquecer privacidade/crawl control).

### S11.15 — Observability de venda

**Events obrigatórios**

- `tenant.onboarding_started`
- `tenant.onboarding_completed`
- `product.created`
- `cart.created`
- `cart.shared_whatsapp`
- `checkout.started`
- `payment.created`
- `payment.approved`
- `campaign.flash_pix_created`
- `assisted_sale.created`
- `customer.whatsapp_opt_in`

**Tasks**

- [x] Padronizar eventos em API.
- [x] Adicionar request id/correlation id no frontend quando possível.
- [x] Dashboard Grafana: checkout funnel, payment success, errors, latency.
- [x] Logs com `store_id`, `tenant_id`, `event`, `order_id`.
- [x] Alertas mínimos: checkout error rate, webhook failure, API 5xx.

**AC**

- Falha em pagamento aparece nos logs com order/payment ids.
- Demo consegue mostrar funil básico.
- Métricas não vazam dados sensíveis.

**Notas de implementação S11.15**

- Criado `apps/api/src/domain/commerce_events.py` como logger/event emitter único para os eventos de venda obrigatórios, com outbox e métrica Prometheus `commerce_events_total` sem labels de cliente/PII.
- Eventos instrumentados nos fluxos de produto, carrinho, checkout, pagamento, webhook aprovado, campanha Pix, venda assistida e opt-in WhatsApp.
- Admin/storefront agora enviam `X-Correlation-ID` por request; API mantém `X-Correlation-ID` no middleware e logs estruturados.
- Falhas de provider/webhook de pagamento geram logs estruturados com `store_id`, `tenant_id` quando disponível, `order_id` e `payment_id`.
- Dashboard provisionado em `infra/observability/grafana/dashboards/commerce-funnel.json`; alertas em `infra/observability/prometheus/commerce-alerts.yml` e mount no `docker-compose.yml`.
- Validação: `ruff` nos arquivos alterados, `pytest test_commerce_events + regressões commerce` (`16 passed`), Vitest/typecheck focados nos clients admin/storefront e validação JSON/YAML de observability.

### S11.16 — Demo stores e go-to-market

**Demo stores**

1. **Celulares/assistência** — template Hangar.
2. **Materiais construção/ferramentas** — template Obra.
3. **Moda/beleza/presente** — template Bossa.

**Tasks**

- [x] Seed realista por vertical: produtos, categorias, imagens, promoções, pedidos.
- [x] Cada demo tem campanha Pix ativa.
- [x] Cada demo tem WhatsApp configurado.
- [x] Cada demo tem 3 clientes e 3 pedidos.
- [x] Criar roteiro comercial de 8 minutos.
- [x] Criar checklist “loja pronta”.
- [x] Atualizar README/runbook de demo.

**AC**

- Demo executa sem setup manual além de seed.
- Roteiro mostra onboarding → produto → campanha → venda WhatsApp → Pix.
- Todos dados parecem brasileiros e plausíveis.

**Notas de implementação S11.16**

- `apps/api/src/scripts/seed.py` agora inclui `DEMO_STORE_SPECS`, `build_demo_store_settings()` e `seed_demo_stores()` para três verticais brasileiras: celulares/assistência (Hangar), materiais de construção (Obra) e moda/beleza/presentes (Bossa).
- Cada demo recebe categorias, marcas, produtos publicados, imagens primárias, estoque, campanha `flash_pix`, WhatsApp configurado, 3 clientes com opt-in e 3 pedidos com pagamento Pix.
- Runbook, roteiro comercial de 8 minutos e checklist “loja pronta” criados em `docs/runbooks/sprint11-demo-stores.md`; README aponta para o runbook.
- Validação sem executar o seed destrutivo completo: `pytest test_demo_seed_specs + test_demo_seed_stores` (`2 passed`) e `ruff` nos arquivos de seed/testes.

---

## 5. Features da Sprint — Especificação Funcional

### 5.1 Loja em 15 minutos

**Fluxo**

1. Criar conta lojista.
2. Informar nome loja, segmento, WhatsApp, Pix.
3. Escolher template.
4. Criar/importar primeiros produtos.
5. Publicar loja.
6. Receber checklist de próximos passos.

**Regras**

- Se loja não tem produto publicado, storefront mostra modo “pré-lançamento” com CTA admin.
- Se Pix não configurado, checkout mostra retirada/WhatsApp, mas alerta admin.
- Se WhatsApp não configurado, CTAs WhatsApp ficam ocultos.

### 5.2 WhatsApp Assisted Commerce

**V1 sem Cloud API obrigatória**

- Usar `wa.me` + mensagens geradas.
- Salvar eventos e consentimento.
- Evitar dependência de aprovação Meta.
- Preparar adapter para Cloud API depois.

**V1 entrega valor agora**

- link carrinho;
- link checkout;
- mensagem Pix;
- campanha;
- venda assistida;
- carrinho abandonado.

### 5.3 Campanhas prontas

**Tipos v1**

- Pix Relâmpago.
- Estoque parado.
- Cliente sumido.
- Produto campeão.
- Frete/retirada local.

**UX**

- “Criar campanha” nunca deve exigir marketing avançado.
- Campos: nome, produtos, desconto, duração, canal.
- Preview sempre antes de publicar.

### 5.4 Command Center

**Princípio**

Dono pequeno não quer BI. Quer ação.

**Card padrão**

- título;
- impacto estimado;
- por que apareceu;
- CTA;
- ignorar;
- link para detalhes.

### 5.5 CRM simples

**Não virar HubSpot.**

Entregar:

- perfil cliente;
- gasto total;
- último pedido;
- consentimento;
- segmento;
- ação rápida WhatsApp.

---

## 6. Mudanças Técnicas Planejadas

### API/Backend

Novos ou ajustados contratos:

- `GET /admin/growth/actions`
- `PATCH /admin/growth/actions/{id}/dismiss`
- `GET /admin/carts/abandoned`
- `POST /admin/assisted-sales`
- `POST /public/carts/{cart_id}/share`
- `GET /public/shared-carts/{token}`
- `GET /admin/customers/segments`
- `POST /admin/campaigns/flash-pix`
- `GET/PATCH /admin/message-templates`
- ajustes em customer auth/register e public product visibility.

Dados novos prováveis:

- `cart_share_tokens`
- `customer_consents`
- `admin_action_dismissals`
- `message_templates`
- campos/eventos de `source`, `utm`, `channel`
- campanha `flash_pix` se promotion engine não suportar via config.

### Frontend Admin

Áreas alteradas:

- Dashboard com Command Center.
- Pedidos com venda assistida.
- Clientes com segmentos/consentimento.
- Integrações/Aparência com WhatsApp claro.
- Campanhas com Pix Relâmpago.
- Onboarding com checklist e publish.

### Storefront

Áreas alteradas:

- PDP: Comprar pelo WhatsApp.
- Carrinho: compartilhar WhatsApp.
- Checkout: opt-in WhatsApp, Pix timer, errors claros.
- Minha conta: consentimento.
- Campanhas: badges/contador.
- Shared cart route.

### Observability

- Event logger único para commerce events.
- Funnel mínimo: visit → cart → checkout → payment.
- Logs estruturados por tenant/store/order.

---

## 7. Test Plan

### API tests

- Produto criado admin aparece public na mesma store.
- Produto de outra store não aparece.
- Shared cart token respeita store, expiração e itens.
- Assisted sale cria pedido com estoque correto.
- Flash Pix aplica só em Pix.
- Carrinho abandonado filtra corretamente.
- Consentimento WhatsApp bloqueia campanha.
- Message template renderiza placeholders válidos.
- Cadastro customer cria sessão/token.

### Vitest Admin

- Command Center renderiza cards e CTA.
- Campaign wizard valida desconto/duração.
- Assisted sale calcula total.
- Customer segment filters renderizam empty/loading/error.
- Message template preview substitui variáveis.

### Vitest Storefront

- WhatsApp link encode correto.
- Checkout Pix timer.
- Cadastro flow handler.
- Shared cart state.
- Opt-in checkbox behavior.

### Playwright E2E críticos

1. Lojista signup/onboarding → publica loja.
2. Admin cria produto → PDP pública carrega.
3. PDP → add cart → WhatsApp share.
4. Cart → checkout → Pix.
5. Cart → checkout → Stripe simulated redirect.
6. Cadastro cliente → minha conta → endereço.
7. Admin venda assistida → link checkout → pedido.
8. Pix relâmpago → badge storefront → desconto checkout.
9. Carrinho abandonado → admin CTA WhatsApp.
10. Troca template → storefront muda visual.

### Visual/a11y

- 3 templates × 5 páginas desktop.
- 3 templates × 3 páginas mobile.
- axe critical zero.
- Lighthouse ≥ 90.

### Final release gate

```bash
cd apps/api && . .venv/bin/activate && ruff check src/ && mypy src/ && pytest -v
cd apps/admin && npm run typecheck && npm run test && npm run build
cd apps/storefront && npm run typecheck && npm run test && npm run build
cd tests/e2e && npx playwright test
cd apps/admin && npx playwright test
```

---

## 8. Plano Comercial e Packaging

### Posicionamento

**“Venda online com cara de marca grande, atendimento de WhatsApp e gestão simples.”**

### Planos sugeridos

| Plano | Preço inicial | Cliente | Recursos |
|---|---:|---|---|
| Starter | R$ 99/mês | MEI/loja pequena | loja, Pix, WhatsApp links, até 100 produtos |
| Pro | R$ 249/mês | loja ativa | campanhas, abandono carrinho, CRM, templates premium |
| Growth | R$ 499/mês | operação maior | multiusuário, analytics, automações, suporte prioritário |
| Design Setup | R$ 1.500+ one-shot | quem quer exclusividade | customização visual e carga inicial |

### Estratégia GTM

1. Nicho inicial: celular/assistência, moda/beleza, material construção.
2. Oferta inicial: “loja no ar em 1 dia + Pix + WhatsApp + campanha”.
3. Prova: demo live por segmento.
4. Aquisição: Instagram/local, parcerias contadores/agências, Sebrae/eventos, indicação.
5. Retenção: Command Center mostra valor semanal.
6. Expansão: add-ons de design, automação WhatsApp oficial, fiscal/logística.

---

## 9. Riscos e Mitigações

| Risco | Impacto | Mitigação |
|---|---|---|
| Escopo grande demais | Sprint não fecha | Fixar V1 WhatsApp por link/template, não Cloud API |
| E2E atual quebrado | Demo ruim | Semana 1 só confiabilidade antes de feature |
| Payment real instável | Pedido perdido | Idempotência, logs, retry, estados claros |
| UX complexa para pequeno lojista | Baixa adoção | Command Center e onboarding guiado |
| LGPD/WhatsApp consentimento ignorado | Risco legal/reputação | Opt-in/opt-out auditável desde v1 |
| Performance visual pesada | Conversão cai | Lighthouse/snapshots como gate |
| Produto vira genérico | Sem diferenciação | Foco: WhatsApp + Pix + design + ação diária |

---

## 10. Fora de Escopo da Sprint

- WhatsApp Cloud API bidirecional completa.
- Emissão NF-e/NFC-e SEFAZ.
- Marketplace sync Mercado Livre/Shopee.
- ERP completo.
- App mobile nativo.
- IA generativa autônoma enviando mensagem sem aprovação humana.
- Multi-país.

Motivo: estes itens podem virar add-ons pós-validação. Sprint deve entregar venda real, confiável, demonstrável.

---

## 11. Cronograma Diário

### Semana 1

- **D1:** investigar/fixar produto admin → public.
- **D2:** fix cadastro customer + sessão.
- **D3:** checkout Pix/Stripe idempotente.
- **D4:** integração tests + E2E desktop.
- **D5:** E2E mobile + regressão admin.

### Semana 2

- **D6:** shared cart backend.
- **D7:** WhatsApp CTAs storefront.
- **D8:** venda assistida admin.
- **D9:** message templates.
- **D10:** consentimento LGPD/WhatsApp + E2E.

### Semana 3

- **D11:** growth actions backend.
- **D12:** Command Center admin.
- **D13:** campanha Pix relâmpago.
- **D14:** carrinho abandonado.
- **D15:** CRM segmentos + testes.

### Semana 4

- **D16:** UX polish critical flows.
- **D17:** visual/a11y/lighthouse.
- **D18:** observability/funnel/logs.
- **D19:** demo stores + seed.
- **D20:** release candidate + full validation + docs.

---

## 12. Acceptance Checklist Final

- [x] Produto admin aparece storefront.
- [x] Cadastro customer funciona.
- [x] Checkout PIX desktop/mobile funciona.
- [x] Checkout Stripe dev/prod-safe funciona.
- [x] Carrinho compartilhável WhatsApp funciona.
- [x] Venda assistida funciona.
- [x] Message templates editáveis funcionam.
- [x] Consentimento WhatsApp auditável.
- [x] Command Center mostra ações úteis.
- [x] Pix Relâmpago aplica desconto corretamente.
- [x] Carrinho abandonado recuperável via WhatsApp.
- [x] Segmentos cliente funcionam.
- [ ] E2E críticos verdes.
- [x] Builds verdes.
- [ ] Lighthouse/a11y dentro da meta.
- [x] 3 demo stores prontas.
- [x] Roteiro comercial pronto.
- [x] Docs/runbook atualizados.

**Validação final parcial executada em 2026-05-30**

- API: `ruff check` focado em S11.15/S11.16 passou; `pytest` focado em commerce events, produto público, shared cart, venda assistida, flash Pix, consentimento e demo seed passou (`18 passed`).
- Storefront: `npm run typecheck`, `npm run test` (`25 passed`) e `npm run build` passaram.
- Admin: `npm run typecheck`, `npm run test` (`281 passed`) e `npm run build` passaram.
- Visual/a11y: `npx playwright test sprint11-visual-a11y.spec.ts --update-snapshots` e depois sem update passaram (`2 passed, 2 skipped`).
- Lighthouse desktop final: home 99/96/100, PDP 98/96/100, checkout 99/100/63. O único gap é SEO do checkout por bloqueio intencional em `robots.txt`.
- Banco local foi recriado/resemeado ao final porque os testes de integração derrubam o schema; seed completo passou e criou as 3 demo stores.

---

## 13. Assumptions

- Sprint 4 semanas, solo dev + AI assistants.
- Produto atual é base; não reescrever arquitetura.
- ICP primário é loja física que vende por WhatsApp.
- WhatsApp v1 usa links/templates, não integração oficial bidirecional.
- MercadoPago/Pix é canal primário Brasil; Stripe fica para cartão/SaaS billing.
- Fiscal completo fica pós-sprint.
