# Sprint: Admin Panel — Polish Total

> **Objetivo**: Elevar cada tela, componente e endpoint do Admin Panel FastShopping a nível de excelência visual, funcional e de performance. Zero rough edges. Produção-ready.

**Duração estimada**: 3 semanas (6 épicos, ~85 tasks)
**Stack**: Next.js 14 · React 18 · Tailwind 3.4 · Recharts · Zod · React Hook Form · TanStack Query · FastAPI · SQLAlchemy · Redis · MinIO · Stripe · Playwright

---

## Sumário

- [Épico 1 — Design System & Fundação Visual](#épico-1--design-system--fundação-visual)
- [Épico 2 — Auth, Login & Onboarding](#épico-2--auth-login--onboarding)
- [Épico 3 — Dashboard & Relatórios](#épico-3--dashboard--relatórios)
- [Épico 4 — Catálogo (Produtos, Categorias, Marcas, Estoque)](#épico-4--catálogo-produtos-categorias-marcas-estoque)
- [Épico 5 — Comercial (Pedidos, Promoções, Cupons, Clientes, Reviews, Carrinhos)](#épico-5--comercial-pedidos-promoções-cupons-clientes-reviews-carrinhos)
- [Épico 6 — Plataforma (Configurações, Aparência, Integrações, Notificações, Mensagens, Usuários, Auditoria, Billing)](#épico-6--plataforma-configurações-aparência-integrações-notificações-mensagens-usuários-auditoria-billing)
- [Épico 7 — Performance, Acessibilidade & QA](#épico-7--performance-acessibilidade--qa)
- [Épico 8 — Backend — Robustez & Performance](#épico-8--backend--robustez--performance)
- [Definition of Done](#definition-of-done)
- [Riscos & Mitigações](#riscos--mitigações)

---

## Épico 1 — Design System & Fundação Visual

> Garantir 100% consistência dos tokens, eliminar legados, e criar base premium para todas as telas.

### 1.1 — Auditoria e consolidação de tokens

| Done | # | Task | Arquivo(s) | Critério de aceite |
|:---:| --- | ------ | ----------- | ------------------- |
| [x] | 1.1.1 | Corrigir `Skeleton` do `@fastshopping/ui` — usa `#242424` hardcoded (legado dark-mode). Migrar para `var(--ink-100)` / `var(--ink-200)` | `packages/ui/src/index.ts` | Skeleton usa CSS vars, sem cor hardcoded |
| [x] | 1.1.2 | Remover aliases legados gold/dark/elevated de `packages/ui/src/tokens.ts` — substituir por referências diretas ink/green | `packages/ui/src/tokens.ts` | Zero referências legadas, grep confirma |
| [x] | 1.1.3 | Auditar todos componentes `apps/admin/src/` — garantir que usam SOMENTE tokens do design system (CSS vars ou Tailwind). Eliminar cores inline/hardcoded | `apps/admin/src/**/*.tsx` | `grep -r "#[0-9a-fA-F]{6}" src/` retorna zero matches fora de globals.css |
| [x] | 1.1.4 | Criar `src/styles/animations.css` — extrair keyframes (`slideIn`, `paletteIn`, `countdownPulse`, `skeleton-shimmer`) de `globals.css` para arquivo dedicado | `globals.css`, `src/styles/animations.css` | Animações em arquivo separado, importado por globals |
| [x] | 1.1.5 | Adicionar variante `warning` ao token semântico — `--warning: #E08A1E`, `--warning-tint: #FFF4E5` em `globals.css` (já existe em `tokens.ts` mas falta no CSS) | `globals.css` | Token warning disponível como CSS var |
| [x] | 1.1.6 | Padronizar shadows — componentes com `box-shadow` inline devem usar `var(--shadow-sm/md/lg)` | `apps/admin/src/**/*.tsx` | Zero box-shadow inline |

### 1.2 — Tipografia & Ícones

| Done | # | Task | Arquivo(s) | Critério de aceite |
|:---:| --- | ------ | ----------- | ------------------- |
| [x] | 1.2.1 | Auditar hierarquia de headings — garantir 1 `<h1>` por página, sequência `h1>h2>h3` sem pulos | Todas as `page.tsx` | Lighthouse heading-order pass |
| [x] | 1.2.2 | Padronizar uso de `.eyebrow` — todas as páginas com section label devem usar `.eyebrow` (mono, uppercase, 10.5px) | Todas as `page.tsx` | Visual consistency, nenhum label ad-hoc |
| [x] | 1.2.3 | Criar classe `.label-field` para labels de formulário — peso 500, ink-700, font-size sm, margin-bottom 6px | `globals.css` | Labels padronizados em todos os forms |
| [x] | 1.2.4 | Revisar ícones Lucide — garantir tamanho consistente (16px inline, 20px em botões, 24px em nav). Remover `size` props hardcoded variados | `apps/admin/src/**/*.tsx` | Tamanhos de ícone padronizados |

### 1.3 — Componentes UI polish

| Done | # | Task | Arquivo(s) | Critério de aceite |
|:---:| --- | ------ | ----------- | ------------------- |
| [x] | 1.3.1 | `ConfirmModal` — adicionar animação de entrada (scale 0.95→1 + fade), backdrop blur | `components/ui/ConfirmModal.tsx` | Transição suave, backdrop-blur-sm |
| [x] | 1.3.2 | `ToastContainer` — posicionar no canto superior direito com stacking (max 3 visíveis), adicionar progress bar de auto-dismiss | `components/ui/ToastContainer.tsx` | Toasts empilham, progress bar visual |
| [x] | 1.3.3 | `CommandPalette` — adicionar seção "Recentes" (últimos 5 acessados via localStorage), ícone por tipo de resultado, highlight do match no texto | `components/ui/CommandPalette.tsx` | Recentes persistem, match highlighting |
| [x] | 1.3.4 | `Pagination` — adicionar "ir para página" input quando total > 10 páginas, melhorar touch targets mobile (min 44px) | `components/ui/Pagination.tsx` | "Ir para" funcional, touch targets 44px |
| [x] | 1.3.5 | `PageHeader` — adicionar suporte a breadcrumb trail com links clicáveis, não apenas prefix string | `components/ui/PageHeader.tsx` | Breadcrumbs clicáveis com `<Link>` |
| [x] | 1.3.6 | `TabsNav` — adicionar count badge opcional por tab (ex: "Pendentes (12)"), transição de underline com CSS transition | `components/ui/TabsNav.tsx` | Badge count, smooth underline transition |
| [x] | 1.3.7 | `ImageUploader` — adicionar crop/resize modal antes do upload, reorder drag-drop entre imagens existentes, feedback visual de compressão (tamanho original vs otimizado) | `components/ui/ImageUploader.tsx` | Crop funcional, drag reorder, info de compressão |
| [x] | 1.3.8 | `AdminEmptyState` — adicionar ilustração SVG leve (não apenas ícone Lucide). Variantes: "sem dados", "sem resultados de busca", "erro" | `components/ui/AdminEmptyState.tsx` | 3 variantes visuais com SVG |
| [x] | 1.3.9 | Criar componente `Drawer` — slide-over lateral reutilizável com backdrop, focus trap, close on Esc, transição 300ms | `components/ui/Drawer.tsx` (novo) | Drawer genérico, usado em OrderDetail e futuros |
| [x] | 1.3.10 | Criar componente `Tooltip` — posicionamento automático, delay 200ms, max-width 250px, arrow indicator | `components/ui/Tooltip.tsx` (novo) | Tooltip sem dependência externa |
| [x] | 1.3.11 | Criar componente `DropdownMenu` — posicionamento portal, keyboard nav (↑↓↵Esc), divider, danger variant | `components/ui/DropdownMenu.tsx` (novo) | Menu dropdown acessível |
| [x] | 1.3.12 | Criar componente `Badge` — consolidar `.badge` CSS em componente React com variantes (accent, dark, danger, warning, info, neutral), sizes (sm, md) | `components/ui/Badge.tsx` (novo) | Badge component tipado |

---

## Épico 2 — Auth, Login & Onboarding

> Primeira impressão impecável. Flow de auth polido, seguro e visualmente premium.

### 2.1 — Login page

| Done | # | Task | Arquivo(s) | Critério de aceite |
|:---:| --- | ------ | ----------- | ------------------- |
| [x] | 2.1.1 | Adicionar animação de entrada — logo fade-in 300ms, form card slide-up 400ms com stagger | `app/login/page.tsx` | Animação suave na carga |
| [x] | 2.1.2 | Input focus — ao carregar página, auto-focus no campo email. Tab order correto (email → password → submit) | `app/login/page.tsx` | Auto-focus e tab order |
| [x] | 2.1.3 | Melhorar lockout UX — circular progress ring em vez de barra linear, contagem regressiva com segundos grandes (font mono, 2xl) | `app/login/page.tsx` | Lockout visualmente claro e premium |
| [x] | 2.1.4 | Adicionar "Lembrar-me" checkbox — persiste email no localStorage (nunca senha) | `app/login/page.tsx` | Checkbox funcional, email persiste |
| [x] | 2.1.5 | Error shake — input com erro faz micro-animação de shake horizontal (2px, 3 ciclos) | `globals.css`, `app/login/page.tsx` | Shake animation no erro |
| [x] | 2.1.6 | Melhorar responsividade mobile — logo menor, padding ajustado, teclado virtual não esconde form | `app/login/page.tsx` | Funciona perfeitamente em 360px width |
| [x] | 2.1.7 | Adicionar rate-limit visual — se API retorna 429, mostrar mensagem clara com tempo de espera | `app/login/page.tsx` | 429 tratado com UX clara |

### 2.2 — Forgot password & Reset

| Done | # | Task | Arquivo(s) | Critério de aceite |
|:---:| --- | ------ | ----------- | ------------------- |
| [x] | 2.2.1 | Forgot password — adicionar ícone de email enviado (check animado) após submit, link "Voltar ao login" visível | `app/login/forgot/page.tsx` | Check animado, navegação clara |
| [x] | 2.2.2 | Reset password — validação de força de senha visual (barra de strength: fraca/média/forte com cores), requisitos listados (min 8 chars, maiúscula, número, especial) | `app/login/reset/page.tsx` | Strength meter + checklist |
| [x] | 2.2.3 | Reset — tratar token expirado/inválido com mensagem amigável e link para "Solicitar novo link" | `app/login/reset/page.tsx` | Token inválido tratado |

### 2.3 — Onboarding wizard

| Done | # | Task | Arquivo(s) | Critério de aceite |
|:---:| --- | ------ | ----------- | ------------------- |
| [x] | 2.3.1 | Step transitions — slide horizontal entre steps com transição CSS (300ms ease-out) | `app/onboarding/page.tsx` | Steps deslizam horizontalmente |
| [x] | 2.3.2 | Step 2 (Template) — preview maior com screenshot/mockup do template, hover zoom | `app/onboarding/page.tsx` | Templates com preview visual rico |
| [x] | 2.3.3 | Step 3 (Tema) — color picker melhorado com paletas sugeridas, preview live da vitrine | `app/onboarding/page.tsx` | Paletas sugeridas + preview |
| [x] | 2.3.4 | Step 4 (Produtos) — melhorar quick-add com campos expandidos (preço, imagem), sucesso com animação de check | `app/onboarding/page.tsx` | Quick-add mais completo |
| [x] | 2.3.5 | Step 5 (Go live) — checklist com ícones animados (check verde slide-in), confetti/celebration ao publicar | `app/onboarding/page.tsx` | Celebração visual ao publicar |
| [x] | 2.3.6 | Progress stepper — adicionar labels de step visíveis, indicador de step atual mais proeminente | `app/onboarding/page.tsx` | Labels visíveis em todas as resoluções |
| [x] | 2.3.7 | Persistência — salvar progresso parcial do wizard em localStorage, retomar onde parou se fechar browser | `app/onboarding/page.tsx` | Progresso persiste entre sessões |

---

## Épico 3 — Dashboard & Relatórios

> Dashboard deve ser o orgulho do admin. Dados claros, visuais bonitos, insights acionáveis.

### 3.1 — Dashboard principal

| Done | # | Task | Arquivo(s) | Critério de aceite |
|:---:| --- | ------ | ----------- | ------------------- |
| [x] | 3.1.1 | KPI cards — adicionar micro-animação de contagem (count-up) nos valores ao carregar, ícone de trend com cor (verde ↑, vermelho ↓) | `app/page.tsx` | Count-up animado, trend colorido |
| [x] | 3.1.2 | Revenue chart — melhorar tooltip (valor formatado BRL, comparação com período anterior em %), hover vertical line | `app/page.tsx` | Tooltip rico, hover line |
| [x] | 3.1.3 | Revenue chart — adicionar toggle "Comparar com período anterior" com linha pontilhada sobreposta | `app/page.tsx` | Comparação visual |
| [x] | 3.1.4 | Sales funnel — visualização em formato de funil SVG com animação de preenchimento, percentuais de conversão entre etapas | `app/page.tsx` | Funil SVG animado |
| [x] | 3.1.5 | Top products — adicionar thumbnail do produto, sparkline de vendas dos últimos 7 dias | `app/page.tsx` | Thumbnails + sparklines |
| [x] | 3.1.6 | Recent orders — status com `StatusBadge` consistente, link clicável para detalhe do pedido | `app/page.tsx` | StatusBadge padronizado, links funcionais |
| [x] | 3.1.7 | Growth actions — melhorar cards (ícone + gradiente sutil por tipo: urgent=red tint, opportunity=green tint, info=blue tint), collapse/expand para ações longas | `app/page.tsx` | Cards diferenciados por tipo |
| [x] | 3.1.8 | AI Insights — estilizar como bloco premium (gradiente sutil, ícone sparkle ✨, borda accent), loading skeleton enquanto gera | `app/page.tsx` | Bloco visualmente diferenciado |
| [x] | 3.1.9 | Period selector — adicionar preset "Hoje", melhorar date picker custom com calendário visual (não input nativo) | `app/page.tsx` | Date picker visual |
| [x] | 3.1.10 | Auto-refresh — indicador visual discreto de última atualização ("Atualizado há 15s"), ícone de refresh manual | `app/page.tsx` | Indicador de refresh visível |
| [x] | 3.1.11 | Layout grid — revisar responsive: 1 col mobile, 2 col tablet, 3-4 col desktop. Cards com height consistente | `app/page.tsx` | Grid responsivo sem quebras |
| [x] | 3.1.12 | Skeleton loading — skeleton específico do dashboard (KPI cards, chart placeholder, table placeholder) durante fetch inicial | `app/page.tsx` | Skeleton fiel ao layout real |

### 3.2 — Dashboard widgets avançados

| Done | # | Task | Arquivo(s) | Critério de aceite |
|:---:| --- | ------ | ----------- | ------------------- |
| [x] | 3.2.1 | `OrderTimeDistribution` — melhorar chart com heatmap visual (cores por intensidade), tooltip com hora + contagem | `components/dashboard/AdvancedWidgets.tsx` | Heatmap visual |
| [x] | 3.2.2 | `ConversionRateWidget` — donut chart com animação de preenchimento, meta line, comparação período anterior | `components/dashboard/AdvancedWidgets.tsx` | Donut animado com meta |
| [x] | 3.2.3 | Criar widget `RevenueByCategory` — treemap ou pie chart com top 5 categorias por faturamento | `components/dashboard/AdvancedWidgets.tsx` | Novo widget funcional |

### 3.3 — Relatórios

| Done | # | Task | Arquivo(s) | Critério de aceite |
|:---:| --- | ------ | ----------- | ------------------- |
| [x] | 3.3.1 | Report type selector — cards visuais em vez de dropdown, com ícone e descrição | `app/relatorios/page.tsx` | Cards de seleção visuais |
| [x] | 3.3.2 | Tabela de preview — adicionar sorting por coluna, highlight de valores extremos (max verde, min vermelho) | `app/relatorios/page.tsx` | Sort funcional + highlights |
| [x] | 3.3.3 | Export — adicionar formato XLSX além de CSV e PDF, feedback visual durante geração | `app/relatorios/page.tsx` | XLSX export funcional |
| [x] | 3.3.4 | `ReportModal` — melhorar preview de impressão, adicionar header com logo FastShopping nos PDFs | `components/dashboard/ReportModal.tsx` | PDF com branding |

---

## Épico 4 — Catálogo (Produtos, Categorias, Marcas, Estoque)

> Core do e-commerce. Cada interação deve ser eficiente e livre de fricção.

### 4.1 — Produtos — Lista

| Done | # | Task | Arquivo(s) | Critério de aceite |
|:---:| --- | ------ | ----------- | ------------------- |
| [x] | 4.1.1 | Thumbnail na tabela — exibir imagem principal do produto (40x40, rounded, fallback com ícone Package) | `components/products/ProductTable.tsx` | Thumbnails visíveis |
| [x] | 4.1.2 | Status pill — usar `StatusBadge` do design system em vez de estilo ad-hoc | `components/products/ProductTable.tsx` | StatusBadge consistente |
| [x] | 4.1.3 | Bulk toolbar — adicionar "Alterar categoria" e "Alterar status" às ações em massa. Feedback com toast de sucesso ("12 produtos atualizados") | `components/products/BulkToolbar.tsx` | Ações bulk expandidas |
| [x] | 4.1.4 | Filtros — adicionar filtro por estoque (com/sem estoque), filtro por "com imagem / sem imagem", persistent filter state na URL | `app/produtos/page.tsx` | Filtros persistem na URL |
| [x] | 4.1.5 | View toggle — adicionar modo grid (card com imagem grande, preço, status) além da tabela | `app/produtos/page.tsx` | Toggle lista/grid funcional |
| [x] | 4.1.6 | Ação rápida — inline edit de preço na tabela (click para editar, Enter para salvar, Esc para cancelar) | `components/products/ProductTable.tsx` | Inline price edit |
| [x] | 4.1.7 | Empty state — quando sem produtos, mostrar CTA visual "Adicione seu primeiro produto" com quick-add ou import CSV | `app/produtos/page.tsx` | Empty state com CTA |

### 4.2 — Produtos — Criar/Editar

| Done | # | Task | Arquivo(s) | Critério de aceite |
|:---:| --- | ------ | ----------- | ------------------- |
| [x] | 4.2.1 | Form layout — sidebar fixa à direita com preview card do produto (imagem, nome, preço, status) que atualiza live enquanto edita | `app/produtos/[id]/page.tsx`, `app/produtos/novo/page.tsx` | Preview live funcional |
| [x] | 4.2.2 | Tab "Detalhes" — rich text editor leve para descrição (bold, italic, lists, links), não textarea plain | `app/produtos/[id]/page.tsx` | Editor rich text |
| [x] | 4.2.3 | Tab "SEO" — preview de como aparecerá no Google (título azul, URL verde, descrição cinza), contadores de caracteres com indicador de ideal (title 50-60, desc 150-160) | `app/produtos/[id]/page.tsx` | Google preview + contadores |
| [x] | 4.2.4 | Tab "Variantes" — melhorar UX de adição (modal com campos agrupados), drag reorder, indicador visual de variante sem estoque | `app/produtos/[id]/page.tsx` | UX de variantes polida |
| [x] | 4.2.5 | Tab "Mídia" — grid de imagens com drag-reorder, bulk upload (múltiplos arquivos simultâneos), badge "Principal" na primeira imagem | `app/produtos/[id]/page.tsx` | Drag reorder + bulk upload |
| [x] | 4.2.6 | Tab "Histórico" — timeline visual com ícones por tipo de ação, diff inline para campos alterados | `components/products/ProductHistoryTab.tsx` | Timeline visual rica |
| [x] | 4.2.7 | Auto-save draft — salvar rascunho automaticamente a cada 30s em localStorage, indicador "Rascunho salvo" | `app/produtos/novo/page.tsx` | Auto-save funcional |
| [x] | 4.2.8 | Unsaved changes guard — `beforeunload` warning se sair da página com alterações não salvas | `app/produtos/[id]/page.tsx` | Warning funcional |
| [x] | 4.2.9 | Validação — erros inline nos campos com scroll automático para primeiro erro, tab com badge de erro quando tem campos inválidos | `app/produtos/[id]/page.tsx` | Scroll to error + tab badge |

### 4.3 — Produtos — Import/Export

| Done | # | Task | Arquivo(s) | Critério de aceite |
|:---:| --- | ------ | ----------- | ------------------- |
| [x] | 4.3.1 | Import CSV — stepper visual (Upload → Preview → Confirm → Resultado), preview com 5 primeiras linhas, highlight de erros por linha | `app/produtos/importar/page.tsx`, `components/products/ImportModal.tsx` | Stepper + preview + erros |
| [x] | 4.3.2 | Export CSV — progress indicator para exports grandes, formato UTF-8 BOM para Excel compatibility | `app/produtos/page.tsx` | Export com BOM |

### 4.4 — Categorias

| Done | # | Task | Arquivo(s) | Critério de aceite |
|:---:| --- | ------ | ----------- | ------------------- |
| [x] | 4.4.1 | Tree view — indent visual por nível, ícones de expand/collapse animados (chevron rotation), badges com contagem de produtos por categoria | `app/categorias/page.tsx` | Tree com indent + count |
| [x] | 4.4.2 | Drag-and-drop reorder — visual feedback durante drag (ghost element, drop zone highlight), persistir nova ordem via API | `app/categorias/page.tsx` | Drag reorder funcional e persistente |
| [x] | 4.4.3 | Create/Edit modal — preview de slug em tempo real, image upload para categoria, SEO fields com preview | `app/categorias/page.tsx` | Modal completo com preview |
| [x] | 4.4.4 | Delete — cascading warning se categoria tem subcategorias, listar produtos afetados | `app/categorias/page.tsx` | Warning detalhado |
| [x] | 4.4.5 | Criar `components/categories/CategoryTree.tsx` — extrair lógica de tree para componente dedicado (pasta está vazia) | `components/categories/CategoryTree.tsx` (novo) | Componente extraído e reutilizável |

### 4.5 — Marcas

| Done | # | Task | Arquivo(s) | Critério de aceite |
|:---:| --- | ------ | ----------- | ------------------- |
| [x] | 4.5.1 | Card grid — hover card eleva com shadow-md transition, logo centralizado com aspect-ratio preservado, fallback com initial letter | `app/marcas/page.tsx` | Cards com hover polido |
| [x] | 4.5.2 | Logo upload — preview circular com crop, feedback de upload (progress bar), placeholder com inicial da marca | `app/marcas/page.tsx` | Upload com crop + preview |
| [x] | 4.5.3 | Create/Edit — slug auto-generated do nome, validação de unicidade, descrição opcional com contadora de chars | `app/marcas/page.tsx` | Form completo |

### 4.6 — Estoque

| Done | # | Task | Arquivo(s) | Critério de aceite |
|:---:| --- | ------ | ----------- | ------------------- |
| [x] | 4.6.1 | Low stock highlight — linhas com estoque abaixo do threshold com background `var(--danger-tint)`, ícone de alerta | `app/estoque/page.tsx` | Highlight visual de estoque baixo |
| [x] | 4.6.2 | Adjustment modal — dropdown de razões (Recebimento, Venda, Perda, Correção, Devolução), campo de quantidade com +/− buttons, nota obrigatória | `app/estoque/page.tsx` | Razões tipadas + UX melhorada |
| [x] | 4.6.3 | History modal — timeline de movimentações por variante, com ícone por tipo, usuário, data, quantidade | `app/estoque/page.tsx` | Timeline de movimentações |
| [x] | 4.6.4 | Threshold edit — inline click-to-edit com auto-save (debounced PATCH), feedback visual de salvamento | `app/estoque/page.tsx` | Inline edit com auto-save |
| [x] | 4.6.5 | Criar `components/inventory/StockChart.tsx` — mini sparkline de estoque ao longo do tempo por variante (pasta vazia) | `components/inventory/StockChart.tsx` (novo) | Sparkline funcional |

---

## Épico 5 — Comercial (Pedidos, Promoções, Cupons, Clientes, Reviews, Carrinhos)

> Fluxos de venda e relacionamento. Performance e clareza são críticos.

### 5.1 — Pedidos — Lista & Kanban

| Done | # | Task | Arquivo(s) | Critério de aceite |
|:---:| --- | ------ | ----------- | ------------------- |
| [x] | 5.1.1 | Kanban — cards com resumo visual (valor, itens count, tempo desde criação, avatar/iniciais do cliente), drag-and-drop entre colunas com animação | `components/orders/OrderKanban.tsx` | Cards ricos + drag animado |
| [x] | 5.1.2 | Kanban — contagem de pedidos por status no header de cada coluna, total revenue por coluna | `components/orders/OrderKanban.tsx` | Contagens + revenue |
| [x] | 5.1.3 | List view — status com `StatusBadge` padronizado, valor em BRL formatado, tempo relativo ("há 2h"), row click → detail sidebar | `components/orders/OrderList.tsx` | Tabela polida |
| [x] | 5.1.4 | Filtros — chips de status ativo com contagem, date range com presets (Hoje, 7d, 30d, Custom), persistent na URL | `app/pedidos/page.tsx` | Filtros com contagem + URL state |
| [x] | 5.1.5 | Search — busca por número do pedido, nome ou email do cliente. Highlight do match na tabela | `app/pedidos/page.tsx` | Search com highlight |
| [x] | 5.1.6 | CSV export — export filtrado (respeita filtros ativos), com todas as colunas, formato BRL | `app/pedidos/page.tsx` | Export filtrado |

### 5.2 — Pedidos — Detalhe

| Done | # | Task | Arquivo(s) | Critério de aceite |
|:---:| --- | ------ | ----------- | ------------------- |
| [x] | 5.2.1 | Migrar para `Drawer` — detalhe do pedido abre em slide-over lateral (em vez de modal), 500px width, scroll interno | `components/orders/OrderDetailModal.tsx` | Drawer component |
| [x] | 5.2.2 | Timeline de status — vertical timeline com ícones, timestamps, user que mudou, animação de progresso | `components/orders/OrderDetailModal.tsx` | Timeline visual |
| [x] | 5.2.3 | Itens do pedido — thumbnail dos produtos, variante, quantidade, preço unitário e subtotal, link para produto | `components/orders/OrderDetailModal.tsx` | Itens com thumbnails |
| [x] | 5.2.4 | Endereço — formatação brasileira (CEP, bairro, cidade/UF), copy button, link para Google Maps | `components/orders/OrderDetailModal.tsx` | Endereço formatado + maps link |
| [x] | 5.2.5 | Pagamento — status visual (pago = green badge, pendente = amber, falhou = red), dados do pagamento (PIX/card), receipt link | `components/orders/OrderDetailModal.tsx` | Payment status visual |
| [x] | 5.2.6 | Notas internas — textarea com avatar do usuário, timestamp, markdown básico (bold, links) | `components/orders/OrderDetailModal.tsx` | Notas com avatar + timestamp |
| [x] | 5.2.7 | Ações — botões contextuais por status (Confirmar pagamento, Enviar, Entregar, Cancelar), `ConfirmModal` para ações destrutivas | `components/orders/OrderDetailModal.tsx` | Ações contextuais |

### 5.3 — Pedidos — Venda assistida & Impressão

| Done | # | Task | Arquivo(s) | Critério de aceite |
|:---:| --- | ------ | ----------- | ------------------- |
| [x] | 5.3.1 | Venda assistida — melhorar busca de produtos (autocomplete com thumbnail + preço + estoque disponível), resumo do carrinho com totais | `app/pedidos/novo/page.tsx` | Autocomplete rico |
| [x] | 5.3.2 | PIX link — QR code visual (gerado client-side), botão copiar link, WhatsApp share com mensagem formatada | `app/pedidos/novo/page.tsx` | QR code + share |
| [x] | 5.3.3 | Print — layout otimizado para impressão térmica (80mm) além de A4, logo FastShopping, dados fiscais | `app/pedidos/print/page.tsx` | Print 80mm + A4 |

### 5.4 — Promoções

| Done | # | Task | Arquivo(s) | Critério de aceite |
|:---:| --- | ------ | ----------- | ------------------- |
| [x] | 5.4.1 | Cards de promoção — visual distinto por tipo (% = purple, fixed = blue, frete grátis = green, buy-X = orange), status ativo/inativo/agendado/expirado | `app/promocoes/page.tsx` | Cards coloridos por tipo |
| [x] | 5.4.2 | Create/Edit form — date picker visual para start/end, product/category/brand selector com search e multi-select, preview de desconto aplicado | `app/promocoes/page.tsx` | Form com selectors ricos |
| [x] | 5.4.3 | Flash Pix — timer countdown visual, WhatsApp message preview, link de campanha copy-to-clipboard | `app/promocoes/page.tsx` | Flash Pix polido |
| [x] | 5.4.4 | Discount preview — calculadora interativa (preço original → preço com desconto → economia), aplicável a produto selecionado | `app/promocoes/page.tsx` | Calculadora funcional |
| [x] | 5.4.5 | Criar `components/promotions/PromotionCard.tsx` — extrair card de promoção para componente (pasta vazia) | `components/promotions/PromotionCard.tsx` (novo) | Componente extraído |

### 5.5 — Cupons

| Done | # | Task | Arquivo(s) | Critério de aceite |
|:---:| --- | ------ | ----------- | ------------------- |
| [x] | 5.5.1 | Tabela — usage progress bar (usados/limite), status badge, copy código com 1 click | `app/cupons/page.tsx` | Progress + copy |
| [x] | 5.5.2 | Create form — code generator automático (random alphanumeric 8 chars), validação de unicidade em tempo real | `app/cupons/novo/page.tsx` | Auto-generate + unique check |
| [x] | 5.5.3 | Bulk create — opção de gerar N cupons únicos de uma vez para campanhas | `app/cupons/novo/page.tsx` | Bulk create funcional |

### 5.6 — Clientes

| Done | # | Task | Arquivo(s) | Critério de aceite |
|:---:| --- | ------ | ----------- | ------------------- |
| [x] | 5.6.1 | Segment sidebar — ícones visuais por segmento, contagem atualizada, click filtra a lista | `app/clientes/page.tsx` | Sidebar com ícones + contagem |
| [x] | 5.6.2 | Customer card — avatar com iniciais (background gerado por hash do nome), badges de segmento (VIP gold, recorrente green) | `app/clientes/page.tsx` | Avatars + badges |
| [x] | 5.6.3 | Detail page — KPIs do cliente (total gasto, quantidade de pedidos, ticket médio, primeiro/último pedido), gráfico de compras ao longo do tempo | `app/clientes/[id]/page.tsx` | KPIs + gráfico |
| [x] | 5.6.4 | WhatsApp — botão de contato direto via wa.me, status de opt-in visual, histórico de mensagens enviadas | `app/clientes/[id]/page.tsx` | WhatsApp integration visual |
| [x] | 5.6.5 | LGPD — modal de confirmação detalhado antes de anonimizar, lista de dados que serão afetados, ação irreversível warning | `app/clientes/[id]/page.tsx` | LGPD modal detalhado |
| [x] | 5.6.6 | Criar `components/customers/CustomerProfile.tsx` — extrair perfil para componente (pasta vazia) | `components/customers/CustomerProfile.tsx` (novo) | Componente extraído |

### 5.7 — Reviews

| Done | # | Task | Arquivo(s) | Critério de aceite |
|:---:| --- | ------ | ----------- | ------------------- |
| [x] | 5.7.1 | Star rating — SVGs preenchidos com cor gold (#F5C518), suporte a meio-estrela, tamanho consistente | `app/reviews/page.tsx` | Stars SVG premium |
| [x] | 5.7.2 | Moderation — bulk approve/reject seleção múltipla, preview do produto avaliado com thumbnail | `app/reviews/page.tsx` | Bulk moderation |
| [x] | 5.7.3 | Admin reply — inline expansion com textarea, preview formatada, timestamp + nome do admin | `app/reviews/page.tsx` | Reply inline polido |
| [x] | 5.7.4 | Filtros — por rating (1-5 estrelas), por produto, por status (pendente/aprovado/rejeitado) | `app/reviews/page.tsx` | Filtros completos |

### 5.8 — Carrinhos abandonados

| Done | # | Task | Arquivo(s) | Critério de aceite |
|:---:| --- | ------ | ----------- | ------------------- |
| [x] | 5.8.1 | Cards — valor total proeminente, tempo desde abandono (cor muda: <1h green, 1-24h amber, >24h red), itens com thumbnail | `app/carrinhos/abandonados/page.tsx` | Cards ricos com urgência visual |
| [x] | 5.8.2 | Recovery — template WhatsApp com preview, link de recuperação copy-to-clipboard, contagem de tentativas de contato | `app/carrinhos/abandonados/page.tsx` | Recovery flow polido |
| [x] | 5.8.3 | Métricas — header com total de carrinhos, valor total abandonado, taxa de recuperação | `app/carrinhos/abandonados/page.tsx` | Métricas resumo |

---

## Épico 6 — Plataforma (Configurações, Aparência, Integrações, Notificações, Mensagens, Usuários, Auditoria, Billing)

> Configurações são confiança. Cada toggle, cada save, deve ser óbvio e seguro.

### 6.1 — Configurações

| Done | # | Task | Arquivo(s) | Critério de aceite |
|:---:| --- | ------ | ----------- | ------------------- |
| [x] | 6.1.1 | Tab navigation — sticky tabs no topo (não scroll horizontal), active tab visualmente claro | `app/configuracoes/page.tsx` | Tabs sticky |
| [x] | 6.1.2 | Store tab — logo/favicon upload com preview circular, CNPJ mascarado (XX.XXX.XXX/XXXX-XX), timezone dropdown com search | `app/configuracoes/page.tsx` | Inputs formatados |
| [x] | 6.1.3 | Payment tab — sandbox/production toggle visual (banner warning em sandbox mode), test connection com feedback inline (success/error/loading) | `app/configuracoes/page.tsx` | Toggle + test feedback |
| [x] | 6.1.4 | Shipping tab — zones table editável, free shipping threshold com preview ("Frete grátis acima de R$ 199,90") | `app/configuracoes/page.tsx` | Zones editáveis + preview |
| [x] | 6.1.5 | Email tab — SMTP test com preview do email enviado, template preview inline | `app/configuracoes/page.tsx` | Test + preview |
| [x] | 6.1.6 | Save feedback — botão salvar sticky no bottom com unsaved changes indicator (dot ou "Alterações não salvas"), loading state | `app/configuracoes/page.tsx` | Save sticky + indicator |
| [x] | 6.1.7 | Sensitive fields — PIX key, API keys, SMTP password: masked por default, reveal button com ícone Eye | `app/configuracoes/page.tsx` | Fields masked |

### 6.2 — Aparência (Storefront customizer)

| Done | # | Task | Arquivo(s) | Critério de aceite |
|:---:| --- | ------ | ----------- | ------------------- |
| [x] | 6.2.1 | Template selector — cards maiores com screenshot mockup de cada template, hover preview expand | `app/configuracoes/aparencia/page.tsx` | Templates com screenshots |
| [x] | 6.2.2 | Color editor — contrast ratio badge (AA/AAA/fail) ao lado de cada par texto/background, suggestion de cor acessível se fail | `app/configuracoes/aparencia/page.tsx` | Contrast badges |
| [x] | 6.2.3 | Font selector — preview text com a fonte selecionada, carregar Google Fonts lazy on hover | `app/configuracoes/aparencia/page.tsx` | Font preview live |
| [x] | 6.2.4 | Live preview — iframe ou rendered preview da vitrine com alterações aplicadas em tempo real | `app/configuracoes/aparencia/page.tsx` | Preview live |
| [x] | 6.2.5 | Save — diff visual das alterações antes de salvar, "Descartar alterações" button | `app/configuracoes/aparencia/page.tsx` | Diff + discard |
| [x] | 6.2.6 | Custom design request — stepper (Descrição → Referências → Enviar), upload de imagens de referência, confirmation page | `components/CustomDesignRequest.tsx` | Stepper polido |

### 6.3 — Integrações

| Done | # | Task | Arquivo(s) | Critério de aceite |
|:---:| --- | ------ | ----------- | ------------------- |
| [x] | 6.3.1 | Service cards — status indicator (connected/disconnected/error) com dot animado, last sync timestamp | `app/integracoes/page.tsx` | Status visual |
| [x] | 6.3.2 | Connection test — resultado inline com detalhes técnicos expansíveis (response time, version, error details) | `app/integracoes/page.tsx` | Test detalhado |
| [x] | 6.3.3 | Webhooks — secret field com copy + regenerate, test ping com response preview (status code, body, latency) | `app/integracoes/page.tsx` | Secret + test response |
| [x] | 6.3.4 | API Keys — created date, last used date, prefix display (sk_live_xxxx...xxxx), revoke com confirmação | `app/integracoes/page.tsx` | Key management polido |
| [x] | 6.3.5 | Webhook events — checkboxes agrupadas por domínio (Orders, Products, Inventory, Customers), select all/none por grupo | `app/integracoes/page.tsx` | Checkboxes agrupadas |

### 6.4 — Notificações

| Done | # | Task | Arquivo(s) | Critério de aceite |
|:---:| --- | ------ | ----------- | ------------------- |
| [x] | 6.4.1 | Templates — preview visual do email HTML renderizado em iframe, mobile/desktop toggle preview | `app/notificacoes/page.tsx` | Email preview responsivo |
| [x] | 6.4.2 | Variables — auto-complete de variáveis ao digitar `{{`, lista com descrições | `app/notificacoes/page.tsx` | Variable autocomplete |
| [x] | 6.4.3 | Feed — unread indicator com dot, group by date ("Hoje", "Ontem", "Esta semana"), mark as read com swipe/click | `app/notificacoes/page.tsx` | Feed agrupado + mark read |
| [x] | 6.4.4 | `NotificationBell` — badge count animado (pulse), dropdown com max 5 recentes + "Ver todas" link | `components/layout/NotificationBell.tsx` | Bell polido |

### 6.5 — Mensagens (WhatsApp templates)

| Done | # | Task | Arquivo(s) | Critério de aceite |
|:---:| --- | ------ | ----------- | ------------------- |
| [x] | 6.5.1 | Template editor — split view (editor esquerda, preview renderizado direita), syntax highlighting de variáveis | `app/mensagens/page.tsx` | Split view |
| [x] | 6.5.2 | Preview — mockup de celular WhatsApp com a mensagem renderizada, variáveis preenchidas com dados sample | `app/mensagens/page.tsx` | WhatsApp mockup |
| [x] | 6.5.3 | Restore default — diff visual (antes → depois) no `ConfirmModal` antes de restaurar | `app/mensagens/page.tsx` | Diff no restore |

### 6.6 — Usuários & Permissões

| Done | # | Task | Arquivo(s) | Critério de aceite |
|:---:| --- | ------ | ----------- | ------------------- |
| [x] | 6.6.1 | User list — avatar com iniciais, role badge colorido, status online/offline indicator, last login timestamp | `app/usuarios/page.tsx` | Avatars + badges + status |
| [x] | 6.6.2 | Invite — email autocomplete se já existe no tenant, role description tooltip ao selecionar, confirmation email preview | `app/usuarios/page.tsx` | Invite polido |
| [x] | 6.6.3 | Permission matrix — header sticky, highlight da célula no hover (row + column), tooltip com descrição de cada permissão | `app/usuarios/permissoes/page.tsx` | Matrix polida |
| [x] | 6.6.4 | Reset to defaults — diff visual (alterações atuais vs defaults) no `ConfirmModal` | `app/usuarios/permissoes/page.tsx` | Diff no reset |

### 6.7 — Auditoria

| Done | # | Task | Arquivo(s) | Critério de aceite |
|:---:| --- | ------ | ----------- | ------------------- |
| [x] | 6.7.1 | Timeline view — opção alternativa à tabela, eventos em timeline vertical com ícones por tipo de ação | `app/auditoria/page.tsx` | Timeline view toggle |
| [x] | 6.7.2 | Diff viewer — side-by-side ou inline diff para campos alterados, syntax highlighting de JSON | `app/auditoria/page.tsx` | Diff visual |
| [x] | 6.7.3 | Filtros — date range com presets, multi-select de entity types e action types com chips | `app/auditoria/page.tsx` | Filtros com chips |
| [x] | 6.7.4 | Export — JSON + CSV com filtros aplicados, LGPD actions destacados | `app/auditoria/page.tsx` | Export filtrado |
| [x] | 6.7.5 | Criar `components/audit/AuditTimeline.tsx` — extrair timeline para componente (pasta vazia) | `components/audit/AuditTimeline.tsx` (novo) | Componente extraído |

### 6.8 — Billing / Assinatura

| Done | # | Task | Arquivo(s) | Critério de aceite |
|:---:| --- | ------ | ----------- | ------------------- |
| [x] | 6.8.1 | Plan cards — design premium com recommended badge ("Mais popular"), feature comparison table, annual discount badge | `components/settings/BillingTab.tsx` | Cards premium |
| [x] | 6.8.2 | Usage gauges — circular progress (donut) em vez de barra linear, cores semafóricas (green < 70%, amber 70-90%, red > 90%) | `components/settings/BillingTab.tsx` | Donuts + semáforo |
| [x] | 6.8.3 | Trial banner — countdown de dias restantes, progress bar de trial, CTA "Fazer upgrade" proeminente | `components/settings/BillingTab.tsx` | Trial banner |
| [x] | 6.8.4 | Invoices — status badge (pago/pendente/falhou), download PDF com 1 click, total em BRL formatado | `components/settings/BillingTab.tsx` | Invoices polidos |
| [x] | 6.8.5 | Stripe error handling — mensagens em português para erros comuns (card_declined, insufficient_funds, expired_card) | `components/settings/BillingTab.tsx` | Erros em PT-BR |

---

## Épico 7 — Performance, Acessibilidade & QA

> Não basta ser bonito. Tem que ser rápido, acessível e testado.

### 7.1 — Performance frontend

| Done | # | Task | Arquivo(s) | Critério de aceite |
|:---:| --- | ------ | ----------- | ------------------- |
| [x] | 7.1.1 | React Query — configurar `staleTime` adequado por recurso (dashboard: 30s, products: 60s, settings: 300s), `placeholderData` com cache anterior | Todos os hooks de fetch | staleTime configurado |
| [x] | 7.1.2 | Optimistic updates — implementar para ações comuns (status change, approve/reject, toggle active) com rollback on error | `app/pedidos/`, `app/reviews/`, etc. | Optimistic + rollback |
| [x] | 7.1.3 | Code splitting — lazy load rotas pesadas (aparência: 29KB, integracoes: 51KB, pedidos: 38KB) com `React.lazy` + Suspense + SkeletonPage | `app/layout.tsx` ou next.js dynamic imports | Bundle size reduzido |
| [x] | 7.1.4 | Image optimization — usar `next/image` para thumbnails de produtos, lazy loading, blur placeholder, WebP format | Componentes com `<img>` | next/image consistente |
| [x] | 7.1.5 | Debounce — garantir debounce em TODOS os inputs de busca (300ms), verificar que não há calls redundantes | Todas as pages com search | Zero calls redundantes |
| [x] | 7.1.6 | Virtual scrolling — implementar para listas com > 100 itens (audit logs, orders) usando `react-window` ou intersection observer | `app/auditoria/`, `app/pedidos/` | Scroll performático |
| [x] | 7.1.7 | Prefetch — prefetch dados de rotas do hover no sidebar (mouseenter → prefetch query) | `components/layout/Sidebar.tsx` | Prefetch funcional |

### 7.2 — Acessibilidade

| Done | # | Task | Arquivo(s) | Critério de aceite |
|:---:| --- | ------ | ----------- | ------------------- |
| [x] | 7.2.1 | Audit completo — rodar axe-core em TODAS as páginas, corrigir todos os issues critical e serious | Todas as pages | Zero axe critical/serious |
| [x] | 7.2.2 | Keyboard navigation — tab order lógico em todas as páginas, visible focus ring, skip-to-content funcional | Todas as pages | Tab order correto |
| [x] | 7.2.3 | ARIA labels — todos os botões de ícone (sem texto) devem ter `aria-label` descritivo | Todas as pages | Zero icon-only sem label |
| [x] | 7.2.4 | Color contrast — todos os pares texto/background devem atingir WCAG AA (4.5:1 text, 3:1 large text) | `globals.css` | AA compliance |
| [x] | 7.2.5 | Screen reader — testar fluxos principais (login, criar produto, mudar status pedido) com NVDA ou VoiceOver | E2E tests | SR usável |
| [x] | 7.2.6 | Reduced motion — verificar que `prefers-reduced-motion` remove TODAS as animações, incluindo as novas adicionadas nesta sprint | `globals.css` | Todas as animações respeitam |

### 7.3 — Layout global

| Done | # | Task | Arquivo(s) | Critério de aceite |
|:---:| --- | ------ | ----------- | ------------------- |
| [x] | 7.3.1 | Sidebar — active nav item com background tint + left accent bar, hover transition suave, collapsed state em tablet (ícones only) | `components/layout/Sidebar.tsx` | Sidebar polida |
| [x] | 7.3.2 | `StoreSwitcher` — dropdown com logo da loja, nome truncado com ellipsis, check icon na loja ativa | `components/layout/StoreSwitcher.tsx` | Switcher polido |
| [x] | 7.3.3 | `TenantBadge` — plano atual com cor por tier (Starter=ink, Growth=green, Scale=gold gradient), upgrade CTA se Starter | `components/layout/TenantBadge.tsx` | Badge por tier |
| [x] | 7.3.4 | `UsageBar` — tooltip com detalhes de uso (X de Y produtos, etc.), cor semafórica | `components/layout/UsageBar.tsx` | Bar + tooltip |
| [x] | 7.3.5 | Mobile — testar todos os fluxos em 360px width, sidebar collapse, touch targets 44px, swipe gestures onde aplicável | Todos os layouts | Mobile impecável |
| [x] | 7.3.6 | 404 Not Found — design consistente com branding, link para dashboard, search suggestion | `app/not-found.tsx` | 404 polido |
| [x] | 7.3.7 | Error boundary — `error.tsx` e `global-error.tsx` com design visual (ícone, mensagem amigável, retry button, link para dashboard) | `app/error.tsx`, `app/global-error.tsx` | Error pages polidas |
| [x] | 7.3.8 | 403 Forbidden — design consistente, nome da permissão necessária, link para pedir acesso ao admin | `app/403/page.tsx` | 403 informativo |

### 7.4 — Testes

| Done | # | Task | Arquivo(s) | Critério de aceite |
|:---:| --- | ------ | ----------- | ------------------- |
| [x] | 7.4.1 | E2E — adicionar testes para: clientes detail, categorias CRUD, marcas CRUD, cupons CRUD, configurações save | `e2e/*.spec.ts` | 5 novos specs |
| [x] | 7.4.2 | E2E — adicionar teste de responsividade (viewport 360px) para login, dashboard, produtos | `e2e/*.spec.ts` | Mobile E2E |
| [x] | 7.4.3 | Visual regression — atualizar screenshots base após todas as mudanças visuais | `e2e/10-visual-regression.spec.ts` | Baselines atualizados |
| [x] | 7.4.4 | Unit tests — adicionar testes para hooks (`usePermission`, `usePlanFeature`, `useHotkeys`), validations.ts, rbac.ts | `tests/unit/*.test.ts` | Cobertura hooks + lib |
| [x] | 7.4.5 | Component tests — adicionar testes de render para: CommandPalette, ConfirmModal, Pagination, TabsNav | `tests/components/*.test.tsx` | Testes de componente |

---

## Épico 8 — Backend — Robustez & Performance

> Frontend bonito com backend frágil = ruim. Garantir solidez em cada endpoint.

### 8.1 — Validação & Error handling

| Done | # | Task | Arquivo(s) | Critério de aceite |
|:---:| --- | ------ | ----------- | ------------------- |
| [x] | 8.1.1 | Input validation — revisar TODOS os endpoints de write (POST/PATCH/DELETE): garantir Pydantic models com validação estrita para cada campo | `apps/api/src/api/v1/admin/*.py` | Pydantic models em todos os writes |
| [x] | 8.1.2 | Error responses — padronizar formato (`{"error": "code", "message": "user_friendly", "details": {...}}`) em TODOS os endpoints | `apps/api/src/api/v1/admin/*.py` | Formato padronizado |
| [x] | 8.1.3 | Error messages PT-BR — todas as mensagens de erro user-facing em português | `lib/friendly-errors.ts`, backend | Erros em PT-BR |
| [x] | 8.1.4 | Rate limiting — implementar rate limit nos endpoints sensíveis (login: 5/min, register: 3/min, forgot-password: 3/min, export: 2/min) | `apps/api/src/api/v1/auth.py`, admin endpoints | Rate limits aplicados |
| [x] | 8.1.5 | Idempotency — garantir que POST endpoints críticos (create order, create product, process refund) usam idempotency key | Admin endpoints críticos | Idempotency implementada |

### 8.2 — Performance backend

| Done | # | Task | Arquivo(s) | Critério de aceite |
|:---:| --- | ------ | ----------- | ------------------- |
| [x] | 8.2.1 | N+1 queries — auditar e corrigir N+1 em: products list (variants, images), orders list (items, payments), customers (orders count) usando `selectinload`/`joinedload` | Admin endpoint files | Zero N+1 nos listagens |
| [x] | 8.2.2 | Pagination — garantir que TODOS os endpoints de list usam keyset/cursor pagination em vez de offset para datasets grandes | `apps/api/src/api/v1/admin/*.py` | Cursor pagination |
| [x] | 8.2.3 | Caching — implementar Redis cache para: dashboard KPIs (TTL 30s), category tree (TTL 300s), plans list (TTL 3600s) | Admin endpoints + Redis | Cache com invalidação |
| [x] | 8.2.4 | Índices DB — verificar e criar índices para: orders.status + store_id, products.store_id + status, audit_logs.store_id + created_at | `alembic/versions/` | Índices criados via migration |
| [x] | 8.2.5 | Bulk operations — otimizar bulk import (batch INSERT em vez de loop), bulk price update (single UPDATE com CASE) | `admin/bulk.py`, `admin/products.py` | Bulk operations otimizados |
| [x] | 8.2.6 | Response compression — habilitar gzip/brotli para responses > 1KB | `apps/api/src/main.py` | Compression ativa |

### 8.3 — Segurança

| Done | # | Task | Arquivo(s) | Critério de aceite |
|:---:| --- | ------ | ----------- | ------------------- |
| [x] | 8.3.1 | RBAC — audit completo: verificar que TODOS os endpoints têm permission guard adequado (nenhum endpoint admin acessível sem auth) | `apps/api/src/api/v1/admin/*.py` | Zero endpoints sem guard |
| [x] | 8.3.2 | Store isolation — verificar que TODAS as queries filtram por `store_id` (multi-tenant safety, zero data leak cross-store) | `apps/api/src/api/v1/admin/*.py` | Store isolation |
| [x] | 8.3.3 | Audit logging — garantir que TODAS as ações de write geram audit log entry (entity_type, action, user_id, before/after) | `apps/api/src/api/v1/admin/*.py` | Audit completo |
| [x] | 8.3.4 | LGPD — verificar que anonymize cobre TODOS os campos PII em TODAS as tabelas (orders, carts, consents, reviews) | `admin/lgpd.py`, `admin/customers.py` | Anonymize completo |
| [x] | 8.3.5 | CSRF — verificar proteção em todos os endpoints que alteram estado | `apps/api/src/main.py` | CSRF proteção |

---

## Definition of Done

Cada task desta sprint só é considerada **Done** quando:

- [x] Código implementado e code-reviewed
- [x] Design visual confere com design system tokens (cores, tipografia, radius, shadows)
- [x] Responsivo — funciona em 360px, 768px, 1024px, 1440px
- [x] Acessível — ARIA labels, focus management, keyboard navigable, contrast AA
- [x] `prefers-reduced-motion` respeitado em novas animações
- [x] Loading states — skeleton ou spinner durante fetch
- [x] Error states — mensagem amigável em PT-BR, retry quando aplicável
- [x] Empty states — CTA visual quando sem dados
- [x] TypeScript — zero `any`, tipos explícitos
- [x] Testes — unit test para lógica, E2E para fluxos novos
- [x] Performance — no N+1, queries indexadas, cache onde aplicável
- [x] Build — `next build` passa sem warnings
- [x] Lint — `eslint` + `prettier` sem erros

---

## Riscos & Mitigações

| Risco | Impacto | Probabilidade | Mitigação |
|-------|---------|---------------|-----------|
| Scope creep — 85 tasks é ambicioso para 3 semanas | Alto | Média | Priorizar Épicos 1-5 na semana 1-2, 6-8 na semana 3. Tasks 7.x e 8.x podem ser cortadas sem afetar UX |
| Breaking changes no design system | Alto | Baixa | Épico 1 executado PRIMEIRO, com visual regression screenshots antes/depois |
| Performance regression com novas animações | Médio | Média | Lighthouse CI no pipeline, budget: FCP < 1.5s, LCP < 2.5s, CLS < 0.1 |
| Conflitos com worktrees ativos (A-storefront, B-backend, C-seeds) | Médio | Alta | Branch dedicada `sprint/admin-polish`, merge after worktree completion |
| Stripe/WhatsApp integration instável em sandbox | Médio | Média | Graceful degradation — funcionalidade funciona sem Stripe/WhatsApp, mostra CTA de configuração |
| Escopo backend (Épico 8) pode exigir migrations | Alto | Média | Migrations em PR separada, reviewed por DBA, rollback plan |

---

## Cronograma Sugerido

```
Semana 1 ─────────────────────────────────────────────────
  │ Épico 1 — Design System (1.1, 1.2, 1.3)     [3 dias]
  │ Épico 2 — Auth/Login/Onboarding              [2 dias]
  │
Semana 2 ─────────────────────────────────────────────────
  │ Épico 3 — Dashboard & Relatórios             [2 dias]
  │ Épico 4 — Catálogo completo                  [3 dias]
  │
Semana 3 ─────────────────────────────────────────────────
  │ Épico 5 — Comercial (Pedidos→Carrinhos)      [2 dias]
  │ Épico 6 — Plataforma (Config→Billing)        [1.5 dias]
  │ Épico 7 — Performance, A11y, QA              [1 dia]
  │ Épico 8 — Backend robustez                   [0.5 dia]
  │
Buffer ───────────────────────────────────────────────────
  │ 2 dias buffer para imprevistos e regression fixes
```

---

> **Meta final**: Cada tela do Admin FastShopping deve parecer que foi desenhada por um time de design de produto premium e implementada por engenheiros sênior obcecados por detalhes. Zero rough edges. Zero estados quebrados. Zero fricção.