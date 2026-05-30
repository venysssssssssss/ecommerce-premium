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

- [ ] Mapear contrato `POST /admin/products` → persistência `store_id`, `status`, `variants`, estoque.
- [ ] Mapear `GET /public/products/{slug}` e dependência `X-Store-Slug`.
- [ ] Ajustar teste para falhar com mensagem útil quando criação retornar não-201/erro.
- [ ] Corrigir root cause: tenant/store/cache/slug.
- [ ] Invalidar cache público após create/update/delete produto.
- [ ] Adicionar integração API: produto criado no admin aparece no public catalog da mesma store.
- [ ] Rodar Playwright `sprint4-storefront.spec.ts` desktop/mobile.

**AC**

- Produto criado via admin aparece na PLP e PDP públicas.
- PDP tem `h1` com nome correto.
- E2E PIX e Stripe avançam além do PDP.
- Cross-tenant continua bloqueado.

### S11.2 — Fix cadastro cliente e sessão storefront

**Problema:** `/cadastro` mostra “Erro na requisição”.

**Tasks**

- [ ] Inspecionar `apps/storefront/src/app/cadastro/page.tsx`, API client e endpoint auth/register.
- [ ] Validar payload esperado: nome, email, telefone, senha, store slug.
- [ ] Corrigir API ou frontend, sem mascarar erro.
- [ ] Persistir sessão customer via auth-store.
- [ ] Redirecionar para `/minha-conta` somente após token salvo.
- [ ] Adicionar teste Vitest para handler de cadastro.
- [ ] Adicionar E2E: cadastro → minha conta → editar telefone.

**AC**

- Cadastro novo funciona.
- Email duplicado exibe erro específico.
- Senha fraca exibe erro específico.
- Sessão persiste após refresh.

### S11.3 — Checkout Pix/Stripe robusto

**Tasks**

- [ ] Garantir cart id criado e persistido antes do checkout.
- [ ] Garantir checkout start recebe dados cliente/endereço válidos.
- [ ] Garantir payment method `pix|card|boleto|pickup` mapeia provider correto.
- [ ] Adicionar timer Pix 30 min quando `expires_at` existir.
- [ ] Garantir retorno Stripe redirect simulado/dev e real/prod com estados claros.
- [ ] Adicionar idempotência por `Idempotency-Key` no complete checkout se ainda incompleta.
- [ ] Testar duplo clique em “Pagar” sem pedido duplicado.

**AC**

- PIX: pedido criado, QR/copia-cola exibido, status pending.
- Stripe: redirect URL válido ou simulado em dev, sem tela quebrada.
- Duplo clique cria 1 pedido.
- Erro payment provider mostra retry seguro.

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

- [ ] Criar endpoint público seguro para snapshot de carrinho compartilhável.
- [ ] Criar short token com expiração e store scope.
- [ ] Adicionar CTA no PDP/carrinho.
- [ ] Usar número WhatsApp do `store.settings`.
- [ ] Encode `wa.me` com texto limpo em PT-BR.
- [ ] Adicionar tracking `source=whatsapp`.
- [ ] Testar mobile: abre link WhatsApp com mensagem correta.

**AC**

- Carrinho compartilhado reabre com itens corretos.
- Token expirado mostra estado “link expirado”.
- Link de outra store não vaza dados.
- CTA some se WhatsApp desativado.

### S11.6 — Pedido assistido no Admin

**Feature:** vendedor cria pedido manual durante conversa de WhatsApp.

**UX**

- Admin `/pedidos/novo` ou modal “Criar venda assistida”.
- Busca produto, adiciona item, escolhe cliente ou cria rápido.
- Gera link checkout ou Pix.
- Copia mensagem pronta.

**Tasks**

- [ ] Reusar endpoint existente de criação de pedido admin se compatível.
- [ ] Criar UI de venda assistida com autocomplete produto.
- [ ] Criar cliente rápido: nome, telefone, email opcional.
- [ ] Permitir retirada/local delivery/shipping básico.
- [ ] Gerar pagamento Pix.
- [ ] Logar evento `assisted_sale.created`.
- [ ] Testar estoque/reserva.

**AC**

- Vendedor cria pedido em ≤ 90s.
- Cliente recebe link/pix.
- Estoque respeitado.
- Pedido aparece no dashboard e relatórios.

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

- [ ] Adicionar tabela/config de message templates por store.
- [ ] Variáveis permitidas: `customer_name`, `order_number`, `payment_link`, `pix_code`, `product_name`, `store_name`.
- [ ] Preview no admin.
- [ ] Botão copiar e abrir WhatsApp.
- [ ] Sanitizar placeholders inválidos.
- [ ] Testar render template.

**AC**

- Template renderiza sem `undefined`.
- Variável inválida gera erro amigável.
- Admin consegue editar e restaurar default.

### S11.8 — Consentimento e LGPD para WhatsApp

**Tasks**

- [ ] Adicionar opt-in WhatsApp no checkout/cadastro.
- [ ] Registrar origem, data/hora, IP/request id.
- [ ] Adicionar opt-out no perfil.
- [ ] Bloquear automações se sem consentimento.
- [ ] Expor no admin perfil cliente.

**AC**

- Cliente controla consentimento.
- Campanhas só incluem opt-in.
- Export LGPD inclui consentimento.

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

- [ ] Criar endpoint `/admin/growth/actions`.
- [ ] Calcular ações com queries determinísticas.
- [ ] Adicionar severidade: `urgent|opportunity|info`.
- [ ] Cada ação tem CTA direto.
- [ ] Permitir marcar como concluída/ocultada.
- [ ] Criar testes com dados seedados.

**AC**

- Dashboard mostra no máximo 7 ações.
- Cada card tem CTA funcional.
- Nada aparece se não houver dados.
- Cross-tenant seguro.

### S11.10 — Campanha Pix Relâmpago

**Feature:** lojista cria oferta rápida em 3 cliques.

**Fluxo**

1. escolher produtos/coleção;
2. desconto;
3. duração;
4. gerar campanha + link + mensagem WhatsApp.

**Tasks**

- [ ] Reusar promotion engine existente.
- [ ] Adicionar tipo `flash_pix` com duração.
- [ ] Aplicar desconto só se método pagamento Pix.
- [ ] Mostrar contador no storefront.
- [ ] Gerar link campanha.
- [ ] Gerar mensagem WhatsApp.
- [ ] Testar expiração automática.

**AC**

- Campanha expira sem intervenção.
- Desconto Pix não aplica em cartão/boleto.
- PDP/PLP mostram badge claro.
- Checkout mostra economia.

### S11.11 — Recuperação de carrinho abandonado

**Feature:** listar carrinhos com intenção de compra e link WhatsApp.

**Tasks**

- [ ] Definir abandonado: cart com item, sem order, atualizado há > 30 min.
- [ ] Criar endpoint `/admin/carts/abandoned`.
- [ ] Exibir cliente se logado ou telefone se checkout iniciou.
- [ ] Criar CTA “Enviar WhatsApp”.
- [ ] Marcar contato feito.
- [ ] Não enviar se opt-out.
- [ ] Testar filtros e privacidade.

**AC**

- Carrinhos aparecem corretamente.
- Não duplica contatos.
- Mensagem contém link para recuperar carrinho.
- Cliente opt-out não entra.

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

- [ ] Adicionar endpoint `/admin/customers/segments`.
- [ ] Adicionar filtros no admin clientes.
- [ ] Exibir LTV, último pedido, pedidos totais.
- [ ] Export CSV segmentado.
- [ ] Criar ação “criar campanha para segmento”.
- [ ] Testar agregações.

**AC**

- Segmento bate com dados de pedidos.
- Export respeita tenant.
- Admin não trava com lista vazia.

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

- [ ] Revisar loading/empty/error states nos fluxos críticos.
- [ ] Padronizar linguagem: clara, brasileira, humana.
- [ ] Adicionar “próximo passo” em todos empty states.
- [ ] Remover termos técnicos do lojista.
- [ ] Garantir mobile-first no storefront.
- [ ] Garantir admin usável em notebook 1366px.
- [ ] Adicionar skeletons onde houver layout shift.

**AC**

- Nenhuma página crítica mostra “undefined”, JSON cru ou erro genérico.
- Cada erro diz causa + ação.
- Checkout mobile sem overlay quebrando CTA.
- Admin principal navega sem scroll horizontal indevido.

### S11.14 — Visual regression + Lighthouse + A11y

**Tasks**

- [ ] Criar snapshots: home, PLP, PDP, cart, checkout para Hangar/Obra/Bossa.
- [ ] Criar snapshots mobile 390px para PDP/checkout/home.
- [ ] Rodar axe-core/Playwright a11y critical.
- [ ] Lighthouse home/PDP/checkout.
- [ ] Corrigir contraste, label, alt, focus trap.
- [ ] Garantir `next/image` ou fallback otimizado.

**AC**

- Sem violação a11y crítica.
- Lighthouse ≥ 90 nas páginas alvo.
- Snapshots versionados ou baseline documentada.
- Design templates não regrediu.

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

- [ ] Padronizar eventos em API.
- [ ] Adicionar request id/correlation id no frontend quando possível.
- [ ] Dashboard Grafana: checkout funnel, payment success, errors, latency.
- [ ] Logs com `store_id`, `tenant_id`, `event`, `order_id`.
- [ ] Alertas mínimos: checkout error rate, webhook failure, API 5xx.

**AC**

- Falha em pagamento aparece nos logs com order/payment ids.
- Demo consegue mostrar funil básico.
- Métricas não vazam dados sensíveis.

### S11.16 — Demo stores e go-to-market

**Demo stores**

1. **Celulares/assistência** — template Hangar.
2. **Materiais construção/ferramentas** — template Obra.
3. **Moda/beleza/presente** — template Bossa.

**Tasks**

- [ ] Seed realista por vertical: produtos, categorias, imagens, promoções, pedidos.
- [ ] Cada demo tem campanha Pix ativa.
- [ ] Cada demo tem WhatsApp configurado.
- [ ] Cada demo tem 3 clientes e 3 pedidos.
- [ ] Criar roteiro comercial de 8 minutos.
- [ ] Criar checklist “loja pronta”.
- [ ] Atualizar README/runbook de demo.

**AC**

- Demo executa sem setup manual além de seed.
- Roteiro mostra onboarding → produto → campanha → venda WhatsApp → Pix.
- Todos dados parecem brasileiros e plausíveis.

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

- [ ] Produto admin aparece storefront.
- [ ] Cadastro customer funciona.
- [ ] Checkout PIX desktop/mobile funciona.
- [ ] Checkout Stripe dev/prod-safe funciona.
- [ ] Carrinho compartilhável WhatsApp funciona.
- [ ] Venda assistida funciona.
- [ ] Message templates editáveis funcionam.
- [ ] Consentimento WhatsApp auditável.
- [ ] Command Center mostra ações úteis.
- [ ] Pix Relâmpago aplica desconto corretamente.
- [ ] Carrinho abandonado recuperável via WhatsApp.
- [ ] Segmentos cliente funcionam.
- [ ] E2E críticos verdes.
- [ ] Builds verdes.
- [ ] Lighthouse/a11y dentro da meta.
- [ ] 3 demo stores prontas.
- [ ] Roteiro comercial pronto.
- [ ] Docs/runbook atualizados.

---

## 13. Assumptions

- Sprint 4 semanas, solo dev + AI assistants.
- Produto atual é base; não reescrever arquitetura.
- ICP primário é loja física que vende por WhatsApp.
- WhatsApp v1 usa links/templates, não integração oficial bidirecional.
- MercadoPago/Pix é canal primário Brasil; Stripe fica para cartão/SaaS billing.
- Fiscal completo fica pós-sprint.
