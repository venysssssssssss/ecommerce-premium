# 08 — Sprint Restante: Análise Completa + Plano de Execução

> **Análise feita por especialista em desenvolvimento de plataformas e-commerce SaaS**
> **Data**: 2026-05-16 | **Baseado em**: auditoria completa do código-fonte do Admin Panel

---

## 1. Resumo Executivo

O admin panel tem **fundação sólida** — design system dark premium, RBAC no sidebar, store switcher multi-tenant, TanStack Query para cache, Zod para validação, e cobertura de 13 rotas. Entretanto, para vender como **produto EXCELENTE no mercado**, há gaps críticos em UX, componentização, funcionalidades incompletas e polimento que impedem a adoção profissional.

### Métricas do Estado Atual

| Módulo | Implementação | Qualidade Produção | Gap |
|--------|:----:|:----:|:---:|
| Dashboard (KPI + Gráficos + Alertas) | ✅ 95% | ⚠️ 75% | Falta filtro customizado funcional, trend comparativo, exportar relatório |
| Login / Auth | ✅ 90% | ⚠️ 70% | Falta: esqueci senha, lockout, 2FA stub, sessão expirada graceful |
| Produtos — Lista | ✅ 90% | ⚠️ 80% | Falta: filtro por categoria/marca/faixa preço, thumbnail na lista |
| Produtos — Criar | ✅ 85% | ⚠️ 75% | Falta: drag-drop upload, preview slug, validação UX melhor |
| Produtos — Editar | ✅ 80% | ⚠️ 70% | Falta: abas organizadas, duplicar, histórico (audit-driven) |
| Categorias | ✅ 85% | ⚠️ 65% | Falta: drag-drop reorder real, ícone/imagem upload integrado |
| Marcas | ✅ 80% | ⚠️ 75% | Falta: logo preview maior, contador funcional |
| Estoque | ✅ 85% | ⚠️ 75% | Falta: threshold editável inline, export, alertas push |
| Pedidos (Lista + Kanban + Detalhe) | ✅ 90% | ⚠️ 80% | Falta: nota fiscal stub, tracking input, print-friendly |
| Promoções | ✅ 85% | ⚠️ 75% | Funcional mas UX complexa |
| Cupons | ✅ 70% | ⚠️ 55% | Lista OK mas form criar cupom `/cupons/novo` é stub vazio |
| Clientes (Lista + Detalhe) | ✅ 80% | ⚠️ 70% | Falta: ticket médio, segmentação, nota interna |
| Reviews | ✅ 75% | ⚠️ 60% | Falta: responder review (UI presente mas não conectada) |
| Configurações (5 abas) | ✅ 85% | ⚠️ 75% | Funcional; falta: logo upload, contato, endereço loja |
| Auditoria + LGPD | ✅ 85% | ⚠️ 75% | Falta: diff before/after visual, download real LGPD |
| Usuários / RBAC | ✅ 80% | ⚠️ 70% | Falta: 7 roles reais (só 3 no select), permissões granulares |
| Multi-tenant (Store Switcher) | ✅ 80% | ⚠️ 70% | Funcional mas falta invalidar TanStack cache ao trocar |
| Polimento Geral | ⚠️ 40% | ❌ 30% | Sem toast system, sem atalhos, a11y parcial, sem skeletons uniformes |

---

## 2. Gaps Críticos para Produto de Mercado (Detalhado)

### 2.1 🔴 Bloqueadores de Lançamento (P0)

#### A) Sistema de Toasts/Notificações Unificado
- **Problema**: Usa `alert()` em 4 lugares, toasts ad-hoc (inline) em configurações/auditoria/usuários
- **Impacto**: UX fragmentada, não-profissional
- **Solução**: Criar `useToast()` hook + `<ToastProvider>` com stack de notificações animadas

#### B) Cupons — Formulário Criar/Editar Inexistente
- **Problema**: `/cupons/novo/page.tsx` existe mas o form é stub
- **Impacto**: Feature anunciada no sidebar mas não funcional
- **Solução**: Implementar CRUD completo de cupons com validação Zod (schema já existe)

#### C) Permissões UI Incompletas (RBAC Frontend)
- **Problema**: Sidebar filtra por role, mas DENTRO das páginas, botões de ação (excluir, editar, criar) não verificam permissão
- **Impacto**: Viewer pode ver botão "Excluir" mesmo sem poder executar (API bloqueia mas UX é confusa)
- **Solução**: HOC/hook `usePermission('manage_products')` que controla visibilidade de ações

#### D) Store Switcher não invalida cache
- **Problema**: `switchStore()` faz `window.location.reload()` — funciona mas é bruto
- **Impacto**: Dados stale se o React Query cache persistir
- **Solução**: `queryClient.clear()` antes do reload, ou trocar para invalidação sem reload

#### E) Esqueci a Senha
- **Problema**: Tela de login não tem "Esqueci minha senha"
- **Impacto**: Bloqueio total do lojista sem suporte técnico
- **Solução**: Link + tela + endpoint `/auth/forgot-password`

#### F) Produtos — Filtros Avançados Faltantes
- **Problema**: Lista filtra apenas por status. Falta: categoria, marca, faixa de preço
- **Impacto**: Com 500+ produtos, impossível encontrar o que precisa
- **Solução**: Expandir `DataToolbar` com selects de categoria/marca + range de preço

### 2.2 🟡 Essenciais para Competitividade (P1)

#### G) Categorias — Drag-Drop Reorder
- **Problema**: Árvore mostra expand/collapse mas não permite arrastar para reordenar
- **Impacto**: Lojistas precisam editar `sort_order` manualmente — UX amadora
- **Solução**: Integrar `@dnd-kit/sortable` ou `react-beautiful-dnd`

#### H) Produtos — Duplicar
- **Problema**: Backlog prevê, mas não há botão na UI
- **Impacto**: Lojistas com variações similares perdem tempo recriando
- **Solução**: Botão na lista + ação `POST /admin/products/{id}/duplicate`

#### I) Produtos — Edição em Abas
- **Problema**: Tudo em scroll vertical contínuo. Sem abas (Detalhes/Mídia/Variantes/SEO/Inventário)
- **Impacto**: Form gigante (476 linhas), difícil navegar
- **Solução**: Refatorar em tabs com state preservado

#### J) Reviews — Responder
- **Problema**: `respondingTo` e `responseText` estão no state mas sem UI de resposta renderizada
- **Impacto**: Moderação incompleta — concorrentes permitem resposta pública
- **Solução**: Implementar modal/inline de resposta + endpoint

#### K) Pedidos — Nota Fiscal Stub
- **Problema**: Detalhe do pedido não tem link para nota fiscal
- **Impacto**: Para e-commerce brasileiro, isso é obrigatório
- **Solução**: Seção "Documentos" com stub de NF-e (dados formatados, PDF futuro)

#### L) Pedidos — Tracking Input
- **Problema**: `tracking_code` existe no tipo mas não há campo para inserir/editar no detalhe
- **Impacto**: Lojista não registra código de rastreio
- **Solução**: Campo editável no detalhe do pedido

#### M) Estoque — Threshold Editável Inline
- **Problema**: `low_stock_threshold` vem da API mas não pode ser editado na tela de estoque
- **Impacto**: Admin não ajusta alertas por SKU
- **Solução**: Inline edit ou modal por item

#### N) Dashboard — Comparativo Período Anterior
- **Problema**: KPIs mostram valor absoluto, sem comparação (vs. período anterior)
- **Impacto**: Lojista não sabe se está crescendo ou diminuindo
- **Solução**: `trend_pct` no dashboard endpoint + chip de % no card

#### O) Clientes — Ticket Médio
- **Problema**: Detalhe mostra total gasto mas não ticket médio
- **Impacto**: Métrica fundamental para CRM
- **Solução**: `total_spent / total_orders` calculado no frontend ou backend

### 2.3 🟢 Polimento Final (P2)

#### P) Skeletons Inconsistentes
- **Problema**: Cada página implementa skeleton de forma diferente. Algumas usam `animate-pulse` com `div`, outras usam `<Skeleton>` do `@thuram/ui`
- **Solução**: Padronizar com componentes skeleton reutilizáveis por tipo (table row, card, form)

#### Q) Empty States sem CTA
- **Problema**: Algumas telas mostram "Nenhum X encontrado" sem ação clara
- **Solução**: Todos os empty states devem ter CTA contextual

#### R) Acessibilidade (a11y)
- **Problema**: Muitos botões só-ícone sem `aria-label`. Foco visível inconsistente. Modais sem trap de foco.
- **Solução**: Auditoria a11y + fix sistemático

#### S) Atalhos de Teclado
- **Problema**: Não implementados
- **Solução**: `useHotkeys` hook global: `g+p` produtos, `g+o` pedidos, `/` foco busca

#### T) Componentização
- **Problema**: 6 pastas de componentes vazias (`products/`, `orders/`, etc.). Todo código em `page.tsx` monolíticos (553 linhas em produtos, 580 em pedidos)
- **Impacto**: Manutenibilidade ruim, impossível testar unitariamente
- **Solução**: Extrair: `<ProductTable>`, `<ProductFilters>`, `<OrderKanban>`, `<OrderDetail>`, `<ConfirmModal>`, etc.

#### U) Responsividade Mobile
- **Problema**: Sidebar fixa 64rem, sem hamburger menu mobile
- **Solução**: Drawer colapsável em `<768px`

#### V) Busca Global (Command Palette)
- **Problema**: Não existe
- **Impacto**: Diferencial competitivo forte
- **Solução**: `Cmd+K` abre palette com busca em produtos/pedidos/clientes

---

## 3. Sprint de Desenvolvimento Completo

### Capacidade: 1 dev sênior full-stack × 4 sprints × 5 dias = 20 dias úteis

---

### Sprint 1 — Infraestrutura UX + Bloqueadores P0 (Dias 1-5)

**Meta**: Eliminar todos os bloqueadores de lançamento. Admin usável sem friction.

| Dia | Manhã (4h) | Tarde (4h) | Pontos |
|-----|-----------|-----------|:------:|
| **D1** | **Toast System**: `useToast()` hook, `<ToastProvider>`, stack animada (sucesso/erro/info/warning). Remover todos os `alert()`. | **Esqueci Senha**: tela `/login/forgot`, endpoint `/auth/forgot-password` + `/auth/reset-password`, email stub | 5 |
| **D2** | **RBAC Frontend**: `usePermission()` hook, `<PermissionGate>` wrapper. Aplicar em: botões excluir/editar em produtos, pedidos, categorias, marcas, promoções, cupons. | **Store Switcher Fix**: `queryClient.clear()` ao trocar loja. Persistir última loja corretamente. Testar com 2 lojas. | 5 |
| **D3** | **Cupons CRUD Completo**: form criar (`/cupons/novo`), editar (modal), conectar com `couponFormSchema`. Vincular a promoção, limite uso, código único. | **Produtos — Filtros Avançados**: adicionar selects de categoria, marca, faixa de preço na toolbar. Sincronizar com URL params. | 5 |
| **D4** | **Componentização Base**: extrair `<ConfirmModal>`, `<PageHeader>`, `<DataTable>`, `<Pagination>`, `<FilterBar>` reutilizáveis do código existente. | **Produtos — Duplicar**: botão na lista + ação. Endpoint `POST /admin/products/{id}/duplicate` se não existe, ou frontend com copy+create. | 4 |
| **D5** | **Produto Editor em Abas**: refatorar `/produtos/[id]/page.tsx` em tabs (Detalhes, Mídia, Variantes, SEO, Especificações). Preservar dirty-state. | **QA Sprint 1**: test pass manual de todas as features tocadas. Fix de bugs. Atualizar `CONTEXT.md`. | 5 |

**Entregáveis Sprint 1** (24 pontos):
- ✅ Sistema de toast unificado
- ✅ Esqueci senha funcional
- ✅ RBAC frontend completo
- ✅ Store switcher correto
- ✅ Cupons CRUD completo
- ✅ Filtros avançados de produtos
- ✅ Componentes base reutilizáveis
- ✅ Duplicar produto
- ✅ Editor de produto em abas

---

### Sprint 2 — Features Core de Mercado (Dias 6-10)

**Meta**: Paridade com concorrentes diretos (Shopify Admin, Nuvemshop).

| Dia | Manhã (4h) | Tarde (4h) | Pontos |
|-----|-----------|-----------|:------:|
| **D6** | **Reviews — Responder**: modal de resposta, endpoint `POST /admin/reviews/{id}/reply`. Exibir resposta na lista. | **Categorias — Drag-Drop Reorder**: integrar `@dnd-kit/sortable`. `PATCH /admin/categories/reorder` batch. Animação smooth. | 5 |
| **D7** | **Pedidos — Tracking + NF**: campo tracking_code editável no detalhe. Seção "Documentos Fiscais" stub com dados formatados. Botão "Imprimir" com `window.print()` CSS. | **Estoque — Threshold Inline + Export**: edit inline do `low_stock_threshold` por item. Botão export CSV da lista filtrada. | 5 |
| **D8** | **Dashboard — Trends Comparativos**: endpoint retorna `previous_period_pct`. Cards KPI mostram chip ▲+15% ou ▼-8%. Tooltip com valor anterior. | **Clientes — Ticket Médio + Notas**: cálculo ticket médio no detalhe. Campo "Nota interna" com save (endpoint `PATCH /admin/customers/{email}/notes`). | 5 |
| **D9** | **Auditoria — Diff Visual**: renderizar `details.before` vs `details.after` em diff colorido (verde/vermelho). Usar JSON diff library. | **Usuários — 7 Roles**: expandir select para as 7 roles do RBAC backend (owner, admin, manager, editor, support, viewer, customer). Tooltip com descrição de cada role. | 4 |
| **D10** | **Configurações — Logo Upload + Contato**: seção de logo da loja (upload), telefone, endereço, email de contato na aba Loja. Preview visual. | **QA Sprint 2**: test pass. Integração com backend. Fix de regressões. | 5 |

**Entregáveis Sprint 2** (24 pontos):
- ✅ Reviews com resposta
- ✅ Categorias drag-drop
- ✅ Tracking code + NF stub
- ✅ Estoque threshold editável + export
- ✅ Dashboard com trends
- ✅ Clientes ticket médio + notas
- ✅ Audit diff visual
- ✅ 7 roles RBAC
- ✅ Settings logo + contato

---

### Sprint 3 — Polimento Profissional (Dias 11-15)

**Meta**: UX premium, acessível, performante. Diferencial visual.

| Dia | Manhã (4h) | Tarde (4h) | Pontos |
|-----|-----------|-----------|:------:|
| **D11** | **Command Palette (⌘K)**: busca global em produtos/pedidos/clientes/configurações. Navegação rápida. | **Atalhos de Teclado**: `g+p`, `g+o`, `g+d`, `g+c`, `g+e`, `g+s`, `/` foco busca. Tooltip de atalhos no sidebar. | 5 |
| **D12** | **Skeletons Unificados**: criar `<TableSkeleton>`, `<CardSkeleton>`, `<FormSkeleton>`. Aplicar em TODAS as 13 rotas. Mesma altura do conteúdo real. | **Empty States com CTA**: revisar todas as telas. Cada empty state tem ilustração, mensagem contextual e botão de ação. | 4 |
| **D13** | **Acessibilidade (a11y)**: aria-labels em todos os botões icon-only. Focus ring visível. Modal focus trap. Skip-to-content. Contraste AA check. | **Responsividade Mobile**: sidebar drawer colapsável <768px. Hamburger menu. Tabelas horizontally scrollable. Formulários stack vertical. | 5 |
| **D14** | **Componentização Profunda**: extrair de `pedidos/page.tsx`: `<OrderKanban>`, `<OrderList>`, `<OrderDetailModal>`, `<RefundModal>`. De `produtos/page.tsx`: `<ProductTable>`, `<BulkToolbar>`, `<ImportModal>`. | **Performance**: lazy load de rotas pesadas. Prefetch de queries adjacentes. `staleTime` otimizado. Image lazy loading. | 5 |
| **D15** | **Login Upgrade**: lockout UI após 5 tentativas (countdown timer). Validação inline rich. Loading state premium com shimmer. Footer com versão. | **QA Final Sprint 3**: Lighthouse a11y ≥ 90. Test pass completo. Regressão visual. | 5 |

**Entregáveis Sprint 3** (24 pontos):
- ✅ Command palette funcional
- ✅ Atalhos de teclado
- ✅ Skeletons uniformes
- ✅ Empty states profissionais
- ✅ a11y completa
- ✅ Mobile responsive
- ✅ Componentes modulares
- ✅ Performance otimizada
- ✅ Login profissional

---

### Sprint 4 — Diferenciação + Produção (Dias 16-20)

**Meta**: Features que separam de commodity. Pronto para deploy.

| Dia | Manhã (4h) | Tarde (4h) | Pontos |
|-----|-----------|-----------|:------:|
| **D16** | **Dashboard — Widgets Avançados**: Top 5 produtos por receita. Mapa de calor de horários de pedido (ou gráfico de distribuição). Taxa de conversão mock. | **Relatórios Export**: botão "Gerar Relatório" no dashboard. PDF com KPIs + gráfico (usar browser print ou jsPDF). Período selecionado. | 5 |
| **D17** | **Produtos — Histórico de Alterações**: tab "Histórico" no editor com lista de changes (derivado de audit log, filtrado por `entity_type=product`). | **Produtos — Upload Drag-Drop Melhorado**: drag-drop zone real (não só click), preview múltiplo, progress bar por arquivo, reorder drag. | 5 |
| **D18** | **Notificações In-App**: badge no sidebar para: estoque baixo, pedidos pendentes >24h, reviews pendentes. Polling ou SSE. Marcar como lido. | **Pedidos — Print View**: `/pedidos/[id]/print` com layout limpo para impressão (detalhes + itens + endereço). CSS `@media print`. | 4 |
| **D19** | **Onboarding Wizard**: primeiro acesso mostra wizard (nome loja, logo, Pix, primeiro produto). Progresso salvo em `settings`. Dismissível. | **E2E Tests Playwright**: 5 flows críticos: login, criar produto, mudar status pedido, ajustar estoque, criar promoção. | 5 |
| **D20** | **Vitest Unit Tests**: `Sidebar.test.tsx` (RBAC), `ProductForm.test.tsx` (Zod), `useToast.test.tsx`, `usePermission.test.tsx`. ≥ 80% coverage em hooks/utils. | **Deploy Readiness**: build prod `npm run build`, verificar bundle size <350KB gzip, env vars documentadas, health check, `CHANGELOG.md` atualizado. | 5 |

**Entregáveis Sprint 4** (24 pontos):
- ✅ Dashboard widgets avançados
- ✅ Relatórios exportáveis
- ✅ Histórico de alterações do produto
- ✅ Upload drag-drop premium
- ✅ Notificações in-app
- ✅ Print view de pedidos
- ✅ Onboarding wizard
- ✅ E2E tests (5 flows)
- ✅ Unit tests (≥80%)
- ✅ Deploy ready

---

## 4. Matriz de Dependências

```mermaid
graph TD
    TOAST[Toast System] --> RBAC_UI[RBAC Frontend]
    TOAST --> CUPONS[Cupons CRUD]
    TOAST --> REVIEWS_RESP[Reviews Responder]
    TOAST --> FORGOT[Esqueci Senha]

    COMP_BASE[Componentes Base] --> COMP_DEEP[Componentização Profunda]
    COMP_BASE --> SKELETONS[Skeletons Unificados]
    COMP_BASE --> EMPTY[Empty States]

    RBAC_UI --> ROLES_7[7 Roles]
    STORE_FIX[Store Switcher Fix] --> NOTIF[Notificações In-App]
    
    FILTROS[Filtros Avançados] --> CMD_K[Command Palette]
    ATALHOS[Atalhos Teclado] --> CMD_K
    
    TABS_PROD[Produto em Abas] --> HIST[Histórico Alterações]
    TABS_PROD --> UPLOAD_DD[Upload Drag-Drop]
    
    A11Y[Acessibilidade] --> DEPLOY[Deploy Ready]
    TESTS_E2E[E2E Tests] --> DEPLOY
    TESTS_UNIT[Unit Tests] --> DEPLOY
```

---

## 5. Riscos e Mitigações

| Risco | Probabilidade | Impacto | Mitigação |
|-------|:-----:|:-----:|-----------|
| API endpoints faltantes (duplicate, reply, notes) | Média | Alto | Implementar stubs no backend antes de começar o sprint frontend |
| Drag-drop em árvore de categorias complexo | Alta | Médio | Usar `@dnd-kit` com fallback para setas up/down se complexo |
| Bundle size estourar 350KB com novas libs | Média | Médio | Dynamic imports para Command Palette, drag-drop, jsPDF |
| Testes E2E flaky com API real | Alta | Médio | MSW (Mock Service Worker) para interceptar requests no Playwright |
| Mobile responsive quebrar layout existente | Média | Médio | Mobile-first approach; test em 360px, 768px, 1024px a cada sprint |

---

## 6. Métricas de Sucesso por Sprint

### Sprint 1 (Fundação)
- [ ] Zero `alert()` no codebase
- [ ] 100% das ações de escrita protegidas por `<PermissionGate>` no frontend
- [ ] Cupons CRUD funcional end-to-end
- [ ] Login com "Esqueci senha" funcional

# Sprint 1 — Progresso de Implementação

## Status: 🔧 Fase 1 Concluída — Infraestrutura UX + Componentes Base

---

## Componentes Implementados (Source)

### 🆕 Hooks (2 novos)

| Arquivo | Função | Linhas |
|---------|--------|:------:|
| [useToast.tsx](file:///home/vanys/BIG/ecommerce-premium/apps/admin/src/hooks/useToast.tsx) | Toast system: context, provider, hook com 4 variantes | ~115 |
| [usePermission.tsx](file:///home/vanys/BIG/ecommerce-premium/apps/admin/src/hooks/usePermission.tsx) | RBAC: roles, permissions, PermissionGate, PermissionProvider | ~115 |

### 🆕 UI Components (7 novos)

| Arquivo | Função |
|---------|--------|
| [ToastContainer.tsx](file:///home/vanys/BIG/ecommerce-premium/apps/admin/src/components/ui/ToastContainer.tsx) | Visual toast stack com ícones, cores, close button |
| [ConfirmModal.tsx](file:///home/vanys/BIG/ecommerce-premium/apps/admin/src/components/ui/ConfirmModal.tsx) | Modal de confirmação reutilizável (danger/warning/default) |
| [PageHeader.tsx](file:///home/vanys/BIG/ecommerce-premium/apps/admin/src/components/ui/PageHeader.tsx) | Header de página com título, subtítulo, ação |
| [Pagination.tsx](file:///home/vanys/BIG/ecommerce-premium/apps/admin/src/components/ui/Pagination.tsx) | Paginação com page numbers, aria attrs |
| [TabsNav.tsx](file:///home/vanys/BIG/ecommerce-premium/apps/admin/src/components/ui/TabsNav.tsx) | Tabs com ARIA roles + TabPanel |
| [Skeletons.tsx](file:///home/vanys/BIG/ecommerce-premium/apps/admin/src/components/ui/Skeletons.tsx) | SkeletonTable, SkeletonCards, SkeletonForm |
| [AdminEmptyState.tsx](file:///home/vanys/BIG/ecommerce-premium/apps/admin/src/components/ui/AdminEmptyState.tsx) | Empty state com icon, título, CTA |
| [index.ts](file:///home/vanys/BIG/ecommerce-premium/apps/admin/src/components/ui/index.ts) | Barrel export |

### ✏️ Arquivos Modificados (3)

| Arquivo | Mudança |
|---------|---------|
| [Providers.tsx](file:///home/vanys/BIG/ecommerce-premium/apps/admin/src/components/layout/Providers.tsx) | Adicionado `ToastProvider` + `ToastContainer` |
| [StoreSwitcher.tsx](file:///home/vanys/BIG/ecommerce-premium/apps/admin/src/components/layout/StoreSwitcher.tsx) | `queryClient.clear()` antes de reload |
| [globals.css](file:///home/vanys/BIG/ecommerce-premium/apps/admin/src/app/globals.css) | slideIn animation, focus ring, btn-outline, btn-admin, print styles |

---

## Testes Implementados (11 test files, ~140 test cases)

| Arquivo de Teste | Tests | Cobre |
|-----------------|:-----:|-------|
| [useToast.test.tsx](file:///home/vanys/BIG/ecommerce-premium/apps/admin/tests/useToast.test.tsx) | 12 | Hook: add, remove, auto-dismiss, persistent, stacking |
| [ToastContainer.test.tsx](file:///home/vanys/BIG/ecommerce-premium/apps/admin/tests/ToastContainer.test.tsx) | 10 | Visual: render, variants, close, aria attrs |
| [usePermission.test.tsx](file:///home/vanys/BIG/ecommerce-premium/apps/admin/tests/usePermission.test.tsx) | 18 | RBAC: 4 roles, PermissionGate, anyOf, fallback |
| [ConfirmModal.test.tsx](file:///home/vanys/BIG/ecommerce-premium/apps/admin/tests/ConfirmModal.test.tsx) | 10 | Modal: open/close, confirm, cancel, loading, aria |
| [Pagination.test.tsx](file:///home/vanys/BIG/ecommerce-premium/apps/admin/tests/Pagination.test.tsx) | 12 | Hidden when 1 page, nav, disabled, aria-current |
| [TabsNav.test.tsx](file:///home/vanys/BIG/ecommerce-premium/apps/admin/tests/TabsNav.test.tsx) | 8 | Active tab, switching, ARIA roles, TabPanel |
| [ui-components.test.tsx](file:///home/vanys/BIG/ecommerce-premium/apps/admin/tests/ui-components.test.tsx) | 16 | Skeletons, EmptyState, PageHeader |
| [sidebar-permissions.test.ts](file:///home/vanys/BIG/ecommerce-premium/apps/admin/tests/sidebar-permissions.test.ts) | 10 | Sidebar nav filtering by role |
| [store-switcher.test.ts](file:///home/vanys/BIG/ecommerce-premium/apps/admin/tests/store-switcher.test.ts) | 7 | Store resolution, slug storage, multi-store |
| [validations.test.ts](file:///home/vanys/BIG/ecommerce-premium/apps/admin/tests/validations.test.ts) | 24 | Product, login, coupon, inventory, refund, invite, brand, category |
| [validations-extended.test.ts](file:///home/vanys/BIG/ecommerce-premium/apps/admin/tests/validations-extended.test.ts) | 26 | Promotion, settings, payment, shipping, email, integrations, review, order status |

> **Total: ~153 test cases across 11 test files**

---

## Como Rodar os Testes

```bash
cd apps/admin
npm test
# ou
npx vitest run
# ou com verbose output
npx vitest run --reporter=verbose
```

---

## Próximos Passos (Sprint 1 restante)

- [ ] Cupons CRUD completo (`/cupons/novo`)
- [ ] Produtos — Filtros avançados (categoria/marca/preço)
- [ ] Produtos — Duplicar
- [ ] Produto Editor em Abas (refatorar `[id]/page.tsx`)
- [ ] Esqueci Senha (`/login/forgot`)


### Sprint 2 (Features)
- [ ] Reviews com resposta visível no storefront (dados presentes)
- [ ] Categorias reordenáveis por drag-drop
- [ ] Dashboard KPIs com trend % vs período anterior
- [ ] 7 roles funcionais no RBAC

### Sprint 3 (Polish)
- [ ] Lighthouse a11y ≥ 90 em `/`, `/produtos`, `/pedidos`
- [ ] Command Palette encontra qualquer produto/pedido em <300ms
- [ ] Mobile usável (360px) em todas as rotas
- [ ] Nenhuma página sem skeleton + empty state

### Sprint 4 (Produção)
- [ ] 5 E2E tests passing no CI
- [ ] ≥ 80% coverage em hooks/utils (vitest)
- [ ] Bundle <350KB gzip
- [ ] Build prod sem erros
- [ ] Onboarding wizard funcional

---

## 7. Inventário de Arquivos a Criar/Modificar

### Novos Arquivos (~30)

```
src/hooks/useToast.ts
src/hooks/usePermission.ts
src/hooks/useHotkeys.ts
src/components/ui/Toast.tsx
src/components/ui/ToastProvider.tsx
src/components/ui/ConfirmModal.tsx
src/components/ui/PageHeader.tsx
src/components/ui/DataTable.tsx
src/components/ui/Pagination.tsx
src/components/ui/FilterBar.tsx
src/components/ui/CommandPalette.tsx
src/components/ui/PermissionGate.tsx
src/components/ui/TabsNav.tsx
src/components/ui/DiffViewer.tsx
src/components/ui/SkeletonTable.tsx
src/components/ui/SkeletonCard.tsx
src/components/ui/EmptyState.tsx (mover de @thuram/ui ou criar local)
src/components/products/ProductTable.tsx
src/components/products/ProductFilters.tsx
src/components/products/BulkToolbar.tsx
src/components/products/ImportModal.tsx
src/components/orders/OrderKanban.tsx
src/components/orders/OrderList.tsx
src/components/orders/OrderDetailModal.tsx
src/components/orders/RefundModal.tsx
src/components/categories/CategoryTree.tsx
src/components/dashboard/KpiCard.tsx
src/components/dashboard/RevenueChart.tsx
src/components/layout/MobileSidebar.tsx
src/app/login/forgot/page.tsx
```

### Arquivos a Modificar (~20)

```
src/app/layout.tsx                    (ToastProvider, HotkeysProvider)
src/app/page.tsx                      (trends, widgets, KpiCard)
src/app/login/page.tsx                (lockout, link esqueci senha)
src/app/produtos/page.tsx             (filtros, componentes, permissões)
src/app/produtos/[id]/page.tsx        (abas, histórico, upload DD)
src/app/produtos/novo/page.tsx        (upload DD melhorado)
src/app/categorias/page.tsx           (drag-drop, componente tree)
src/app/marcas/page.tsx               (permissões)
src/app/estoque/page.tsx              (threshold inline, export)
src/app/pedidos/page.tsx              (tracking, NF, componentes)
src/app/promocoes/page.tsx            (permissões)
src/app/cupons/page.tsx               (integrar form CRUD)
src/app/cupons/novo/page.tsx          (implementar form completo)
src/app/clientes/page.tsx             (ticket médio)
src/app/clientes/[id]/page.tsx        (ticket médio, notas)
src/app/reviews/page.tsx              (responder review)
src/app/configuracoes/page.tsx        (logo, contato)
src/app/auditoria/page.tsx            (diff visual)
src/app/usuarios/page.tsx             (7 roles)
src/components/layout/Sidebar.tsx     (atalhos, badges, mobile)
src/components/layout/StoreSwitcher.tsx (cache invalidation)
src/app/globals.css                   (focus ring, print, mobile)
```

---

## 8. Total de Pontos

| Sprint | Pontos | Foco |
|--------|:------:|------|
| Sprint 1 | 24 | Bloqueadores P0 + Infra UX |
| Sprint 2 | 24 | Features Core Mercado |
| Sprint 3 | 24 | Polimento Profissional |
| Sprint 4 | 24 | Diferenciação + Produção |
| **TOTAL** | **96** | **20 dias úteis** |

---

> **Nota**: O backlog original (02-backlog.md) listava ~135 pontos. Muitos itens já foram implementados (KPIs, lista produtos, kanban pedidos, etc.). Restam efetivamente **96 pontos** distribuídos em 4 sprints, priorizados por impacto no mercado.
