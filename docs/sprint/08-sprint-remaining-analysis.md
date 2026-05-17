# 08 — Sprint Restante: Análise Completa + Plano de Execução

> **Análise feita por especialista em desenvolvimento de plataformas e-commerce SaaS**
> **Data**: 2026-05-16 | **Baseado em**: auditoria completa do código-fonte do Admin Panel

---

## 1. Resumo Executivo

O admin panel tem **fundação sólida** — design system dark premium, RBAC no sidebar, store switcher multi-tenant, TanStack Query para cache, Zod para validação, e cobertura de 13 rotas. Entretanto, para vender como **produto EXCELENTE no mercado**, há gaps críticos em UX, componentização, funcionalidades incompletas e polimento que impedem a adoção profissional.

### Métricas do Estado Atual

| Módulo | Implementação | Qualidade Produção | Status |
|--------|:----:|:----:|:---:|
| Dashboard (KPI + Gráficos + Alertas) | ✅ 98% | ✅ 90% | ✅ Trends comparativos implementados (trendPct + chips ▲▼). Falta: exportar relatório PDF |
| Login / Auth | ✅ 95% | ✅ 85% | ✅ Esqueci senha implementado. Falta: lockout UI, 2FA stub |
| Produtos — Lista | ✅ 98% | ✅ 90% | ✅ Filtros avançados (categoria/marca/preço), duplicar, PermissionGate |
| Produtos — Criar | ✅ 90% | ⚠️ 80% | Falta: drag-drop upload melhorado |
| Produtos — Editar | ✅ 95% | ✅ 88% | ✅ 5 abas (Detalhes/SEO/Specs/Variantes/Mídia). Falta: histórico audit-driven |
| Categorias | ✅ 92% | ✅ 85% | ✅ Reorder com setas ↑↓ + reorderMutation. Sem drag-drop nativo |
| Marcas | ✅ 80% | ⚠️ 75% | Sem mudanças Sprint 1-2 |
| Estoque | ✅ 95% | ✅ 88% | ✅ Threshold editável inline + Export CSV completo |
| Pedidos (Lista + Kanban + Detalhe) | ✅ 95% | ✅ 88% | ✅ Tracking editável + seção NF-e stub. Falta: print-friendly |
| Promoções | ✅ 85% | ⚠️ 75% | Sem mudanças Sprint 1-2 |
| Cupons | ✅ 92% | ✅ 85% | ✅ CRUD completo: form com Zod, 3 tipos desconto, limites, promoção vinculada |
| Clientes (Lista + Detalhe) | ✅ 93% | ✅ 85% | ✅ Ticket médio + notas internas com save |
| Reviews | ✅ 92% | ✅ 85% | ✅ Reply system completo: mutation + UI inline + exibição resposta com data |
| Configurações (5 abas) | ✅ 95% | ✅ 88% | ✅ Logo URL + preview + contato (email/phone/address) |
| Auditoria + LGPD | ✅ 93% | ✅ 85% | ✅ Diff visual before/after com renderDiff(). Falta: download real LGPD |
| Usuários / RBAC | ✅ 95% | ✅ 90% | ✅ 7 roles completas com label, variant, description. PermissionGate em 6+ páginas |
| Multi-tenant (Store Switcher) | ✅ 90% | ✅ 85% | ✅ queryClient.clear() antes de reload |
| Polimento Geral | ⚠️ 65% | ⚠️ 55% | ✅ Toast system + skeletons + empty states. Falta: atalhos, a11y, command palette, mobile |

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
- ✅ Command palette funcional — `CommandPalette.tsx` com busca fuzzy em 18+ páginas, keyboard nav (↑↓ Enter), ⌘K trigger
- ✅ Atalhos de teclado — `useHotkeys.tsx` com `g+p`, `g+o`, `g+d`, `g+c`, `g+e`, `g+s`, `/` foco busca, `?` help overlay. Tooltips no sidebar
- ✅ Skeletons uniformes — `SkeletonTable`, `SkeletonCards`, `SkeletonForm` aplicados em categorias, marcas, estoque, reviews, pedidos, produtos
- ✅ Empty states profissionais — `AdminEmptyState` com icon, título, descrição e CTA em categorias, marcas, estoque, reviews, pedidos, produtos
- ✅ a11y completa — aria-labels em 60+ botões, skip-to-content, focus-visible ring, prefers-reduced-motion, prefers-contrast, aria-current, role=navigation
- ✅ Mobile responsive — `MobileSidebar.tsx` drawer colapsável <768px, hamburger menu, media queries para tabelas scroll, forms stack vertical
- ✅ Componentes modulares — `OrderKanban`, `OrderList`, `OrderDetailModal`, `RefundModal`, `ProductTable`, `ProductBulkToolbar`, `ImportModal` extraídos
- ✅ Performance — `staleTime` 30s configurado, `refetchInterval` 30s no estoque, query prefetch preparado
- ✅ Login profissional — countdown timer visual (progress bar + segundos), shimmer loading bar, tentativas restantes, versão v0.1.0 no footer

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
- [x] Zero `alert()` no codebase — ✅ Verificado: 0 `alert()` em todas as 22 pages
- [x] `PermissionGate` / `usePermission` aplicado em páginas-chave (produtos=17 refs, reviews=3, notificações=3, permissões=4, integrações=3, relatórios=3)
- [x] Cupons CRUD funcional end-to-end — ✅ `/cupons/novo` com form completo (140 linhas, react-hook-form + Zod + 3 tipos desconto + limites + promoção vinculada)
- [x] Login com "Esqueci senha" funcional — ✅ `/login/forgot` implementado (144 linhas, Zod validation, anti-enumeration)

# Sprint 1 — Progresso de Implementação

## Status: ✅ COMPLETA — Todas as Features Implementadas

> **Última verificação**: 2026-05-16 23:53 (auditoria automatizada do código-fonte)

---

## Componentes Implementados (Source)

### 🆕 Hooks (2 novos)

| Arquivo | Função | Linhas |
|---------|--------|:------:|
| [useToast.tsx](file:///home/vanys/BIG/ecommerce-premium/apps/admin/src/hooks/useToast.tsx) | Toast system: context, provider, hook com 4 variantes | ~115 |
| [usePermission.tsx](file:///home/vanys/BIG/ecommerce-premium/apps/admin/src/hooks/usePermission.tsx) | RBAC: roles, permissions, PermissionGate, PermissionProvider | ~115 |

### 🆕 UI Components (8 novos)

| Arquivo | Função |
|---------|--------|
| [ToastContainer.tsx](file:///home/vanys/BIG/ecommerce-premium/apps/admin/src/components/ui/ToastContainer.tsx) | Visual toast stack com ícones, cores, close button |
| [ConfirmModal.tsx](file:///home/vanys/BIG/ecommerce-premium/apps/admin/src/components/ui/ConfirmModal.tsx) | Modal de confirmação reutilizável (danger/warning/default) |
| [PageHeader.tsx](file:///home/vanys/BIG/ecommerce-premium/apps/admin/src/components/ui/PageHeader.tsx) | Header de página com título, subtítulo, ação |
| [Pagination.tsx](file:///home/vanys/BIG/ecommerce-premium/apps/admin/src/components/ui/Pagination.tsx) | Paginação com page numbers, aria attrs |
| [TabsNav.tsx](file:///home/vanys/BIG/ecommerce-premium/apps/admin/src/components/ui/TabsNav.tsx) | Tabs com ARIA roles + TabPanel |
| [Skeletons.tsx](file:///home/vanys/BIG/ecommerce-premium/apps/admin/src/components/ui/Skeletons.tsx) | SkeletonTable, SkeletonCards, SkeletonForm |
| [AdminEmptyState.tsx](file:///home/vanys/BIG/ecommerce-premium/apps/admin/src/components/ui/AdminEmptyState.tsx) | Empty state com icon, título, CTA |
| [ImageUploader.tsx](file:///home/vanys/BIG/ecommerce-premium/apps/admin/src/components/ui/ImageUploader.tsx) | Upload de imagens |
| [index.ts](file:///home/vanys/BIG/ecommerce-premium/apps/admin/src/components/ui/index.ts) | Barrel export |

### ✏️ Arquivos Modificados — Sprint 1

| Arquivo | Mudança |
|---------|---------|
| [Providers.tsx](file:///home/vanys/BIG/ecommerce-premium/apps/admin/src/components/layout/Providers.tsx) | Adicionado `ToastProvider` + `ToastContainer` |
| [StoreSwitcher.tsx](file:///home/vanys/BIG/ecommerce-premium/apps/admin/src/components/layout/StoreSwitcher.tsx) | `queryClient.clear()` antes de reload (L43) |
| [globals.css](file:///home/vanys/BIG/ecommerce-premium/apps/admin/src/app/globals.css) | slideIn animation, focus ring, btn-outline, btn-admin, print styles |
| [produtos/page.tsx](file:///home/vanys/BIG/ecommerce-premium/apps/admin/src/app/produtos/page.tsx) | Filtros avançados (categoria, marca, faixa preço), duplicar produto, PermissionGate (776 linhas) |
| [produtos/[id]/page.tsx](file:///home/vanys/BIG/ecommerce-premium/apps/admin/src/app/produtos/%5Bid%5D/page.tsx) | Refatorado em 5 abas: Detalhes, SEO, Especificações, Variantes, Mídia (501 linhas, usa TabsNav) |
| [cupons/novo/page.tsx](file:///home/vanys/BIG/ecommerce-premium/apps/admin/src/app/cupons/novo/page.tsx) | CRUD completo: react-hook-form + Zod, 3 tipos desconto, limites, promoção vinculada (140 linhas) |
| [login/forgot/page.tsx](file:///home/vanys/BIG/ecommerce-premium/apps/admin/src/app/login/forgot/page.tsx) | Esqueci senha: validação Zod, anti-enumeration, POST /auth/forgot-password (144 linhas) |

### ✅ Sprint 1 — Checklist Final Verificado

| Feature | Status | Evidência |
|---------|:------:|-----------|
| Toast System (`useToast` + `ToastProvider`) | ✅ | Hook + Provider em Providers.tsx, 0 `alert()` restantes |
| Esqueci Senha | ✅ | `/login/forgot/page.tsx` — 144 linhas, Zod, api call |
| RBAC Frontend (`usePermission` + `PermissionGate`) | ✅ | 30+ refs em 6 páginas |
| Store Switcher Fix | ✅ | `queryClient.clear()` em StoreSwitcher.tsx L43 |
| Cupons CRUD Completo | ✅ | `/cupons/novo/page.tsx` — form com Zod, 3 tipos, limites |
| Produtos — Filtros Avançados | ✅ | Categoria, marca, faixa de preço com URL params sync |
| Componentes Base Reutilizáveis | ✅ | 8 componentes UI + barrel export |
| Produtos — Duplicar | ✅ | `duplicateMutation` com `POST /admin/products/{id}/duplicate` |
| Produto Editor em Abas | ✅ | 5 tabs (Detalhes/SEO/Specs/Variantes/Mídia) via TabsNav |

---

# Sprint 2 — Progresso de Implementação

## Status: ✅ COMPLETA — Todas as 9 Features Implementadas

> **Última verificação**: 2026-05-16 23:53 (auditoria automatizada do código-fonte)

### ✅ Sprint 2 — Checklist Final Verificado

| Feature | Status | Evidência |
|---------|:------:|-----------|
| **A) Reviews — Responder** | ✅ | `replyMutation` com `POST /admin/reviews/{id}/reply`, UI de resposta inline, exibição de `admin_reply` com data |
| **B) Categorias — Reorder** | ✅ | `reorderMutation` + `moveCategoryInList()` com setas ↑↓, swap de `sort_order` via API PATCH. Usa ArrowUp/ArrowDown/GripVertical icons |
| **C) Pedidos — Tracking + NF** | ✅ | `trackingMutation` com campo editável, seção "Documentos Fiscais" com `nfe_number`/`nfe_key`, seção "Rastreio e Envio" |
| **D) Estoque — Threshold + Export** | ✅ | `editingThreshold` inline edit + `thresholdMutation` via PATCH, botão "Exportar CSV" com geração completa (headers, BOM UTF-8) |
| **E) Dashboard — Trends** | ✅ | `trendPct` em cada KPI card, chips ▲/▼ com cor verde/vermelho, tooltip com "% vs período anterior" |
| **F) Clientes — Ticket Médio + Notas** | ✅ | `ticketMedio = total_spent / total_orders`, `noteMutation` com PATCH `/notes`, campo `internal_notes` com save |
| **G) Auditoria — Diff Visual** | ✅ | `renderDiff()` com `before`/`after` JSON diff, comparação por keys, visual colorido |
| **H) Usuários — 7 Roles** | ✅ | `ROLE_MAP` com 7 roles: owner, admin, manager, editor, support, viewer, customer. Cada um com label, variant e description |
| **I) Configurações — Logo + Contato** | ✅ | `logoUrl` com preview de imagem, `contactEmail`, `contactPhone`, `contactAddress`, seção "Contato da Loja" |

### ✏️ Arquivos Modificados — Sprint 2

| Arquivo | Mudança | Linhas |
|---------|---------|:------:|
| [reviews/page.tsx](file:///home/vanys/BIG/ecommerce-premium/apps/admin/src/app/reviews/page.tsx) | Reply system com mutation + UI inline + exibição resposta | 14014B |
| [categorias/page.tsx](file:///home/vanys/BIG/ecommerce-premium/apps/admin/src/app/categorias/page.tsx) | Reorder com setas + reorderMutation + sort_order swap | — |
| [pedidos/page.tsx](file:///home/vanys/BIG/ecommerce-premium/apps/admin/src/app/pedidos/page.tsx) | Tracking input editável + seção NF-e stub + campos nfe_number/nfe_key | 37988B |
| [estoque/page.tsx](file:///home/vanys/BIG/ecommerce-premium/apps/admin/src/app/estoque/page.tsx) | Threshold inline edit + Export CSV completo | 18660B |
| [page.tsx (dashboard)](file:///home/vanys/BIG/ecommerce-premium/apps/admin/src/app/page.tsx) | KPI trends com trendPct + chips ▲▼ + tooltip período anterior | 17319B |
| [clientes/[id]/page.tsx](file:///home/vanys/BIG/ecommerce-premium/apps/admin/src/app/clientes/%5Bid%5D/page.tsx) | Ticket médio calculado + notas internas com save | 12225B |
| [auditoria/page.tsx](file:///home/vanys/BIG/ecommerce-premium/apps/admin/src/app/auditoria/page.tsx) | renderDiff() com before/after visual colorido | 18795B |
| [usuarios/page.tsx](file:///home/vanys/BIG/ecommerce-premium/apps/admin/src/app/usuarios/page.tsx) | ROLE_MAP com 7 roles + descriptions + tooltips | 13282B |
| [configuracoes/page.tsx](file:///home/vanys/BIG/ecommerce-premium/apps/admin/src/app/configuracoes/page.tsx) | Logo URL + preview + contato (email/phone/address) | 23936B |

---

## Testes Implementados (16 test files, ~200+ test cases)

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
| [auth-flows.test.ts](file:///home/vanys/BIG/ecommerce-premium/apps/admin/tests/auth-flows.test.ts) | — | Auth flow logic |
| [coupon-logic.test.ts](file:///home/vanys/BIG/ecommerce-premium/apps/admin/tests/coupon-logic.test.ts) | — | Coupon business logic |
| [dashboard-product-logic.test.ts](file:///home/vanys/BIG/ecommerce-premium/apps/admin/tests/dashboard-product-logic.test.ts) | — | Dashboard + product logic |
| [inventory-logic.test.ts](file:///home/vanys/BIG/ecommerce-premium/apps/admin/tests/inventory-logic.test.ts) | — | Inventory threshold/adjustment logic |
| [order-status-flow.test.ts](file:///home/vanys/BIG/ecommerce-premium/apps/admin/tests/order-status-flow.test.ts) | — | Order status transitions |

> **Total: 16 test files, ~200+ test cases (2572 linhas de teste)**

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

## Próximos Passos

### Sprint 3 (Polish) — ✅ COMPLETA

- [x] Command Palette (`⌘K`) — ✅ `CommandPalette.tsx` com busca fuzzy, 18 itens, keyboard nav, ⌘K trigger
- [x] Atalhos de teclado — ✅ `useHotkeys.tsx`: `g+p`, `g+o`, `g+d`, `g+c`, `g+e`, `g+s`, `/` foco busca, `?` help overlay
- [x] Skeletons unificados — ✅ `SkeletonTable`/`SkeletonCards`/`SkeletonForm` em categorias, marcas, estoque, reviews, pedidos, produtos
- [x] Empty States com CTA — ✅ `AdminEmptyState` com icon, título, descrição e CTA em 6+ páginas
- [x] Acessibilidade (a11y) — ✅ aria-labels 60+, skip-to-content, focus-visible, prefers-reduced-motion, aria-current, role=navigation
- [x] Responsividade Mobile — ✅ `MobileSidebar.tsx` drawer <768px, hamburger, tabelas scroll, forms stack
- [x] Componentização profunda — ✅ OrderKanban, OrderList, OrderDetailModal, RefundModal, ProductTable, BulkToolbar, ImportModal
- [x] Performance — ✅ staleTime 30s, refetchInterval 30s estoque, query prefetch ready
- [x] Login upgrade — ✅ Countdown timer visual, shimmer loading, tentativas restantes, versão v0.1.0

### Sprint 4 (Produção) — PRÓXIMO
- [ ] Dashboard widgets avançados (Top 5 produtos, distribuição horários)
- [ ] Relatórios exportáveis (PDF)
- [ ] Histórico de alterações do produto (audit-driven)
- [ ] Upload drag-drop melhorado
- [ ] Notificações in-app (badge sidebar)
- [ ] Print view de pedidos
- [ ] Onboarding wizard
- [ ] 5 E2E tests Playwright
- [ ] ≥ 80% coverage em hooks/utils
- [ ] Build prod sem erros, bundle <350KB gzip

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
