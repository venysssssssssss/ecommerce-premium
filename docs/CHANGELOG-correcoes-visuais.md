# Changelog — Correções Visuais

Registro de todas as alterações a partir do último commit do branch `correcoes-visuais`.

---

## 1. Modo Escuro (Dark Mode)

### 1.1 Variáveis CSS — `apps/admin/src/app/globals.css`

Adicionadas ao bloco `:root[data-theme="dark"]`:

| Variável | Valor | Propósito |
|---|---|---|
| `--green-50` | `color-mix(in srgb, var(--accent) 16%, var(--surface))` | Background de badges/cards no dark mode |
| `--green-100` | `color-mix(in srgb, var(--accent) 28%, var(--surface))` | Background sutil verde |
| `--green-700` | `var(--accent-text)` | Texto verde (ex: badges accent) |
| `--ink-50` | `#10161D` | Fundo mais claro que surface |
| `--ink-100` | `#1A212B` | Fundo de skeleton, hover |
| `--ink-200` | `var(--border)` | Bordas |
| `--ink-300` | `var(--border-strong)` | Bordas fortes |
| `--ink-400` | `var(--text-faint)` | Texto secundário (SVG fill) |
| `--ink-500` | `var(--text-soft)` | Texto terciário |
| `--ink-600` | `var(--text-soft)` | Texto soft |
| `--ink-700` | `var(--text)` | Texto primário |
| `--ink-900` | `var(--text)` | Texto escuro (SVG fill) |
| `--ink-950` | `var(--text)` | Texto mais escuro (SVG fill) |

### 1.2 Pontes CSS (utility bridges)

```css
/* Gradientes — impedem branco puro no dark mode */
.to-white       → --tw-gradient-to: var(--surface)
.via-white      → --tw-gradient-via: var(--surface)
.from-green-50  → --tw-gradient-from: color-mix(...)

/* bg-green-50 com modificadores de opacidade (ex: bg-green-50/50) */
[class*="bg-green-50/"] → color-mix(...)

/* from-green-50 com opacidade (ex: from-green-50/40) */
[class*="from-green-50/"] → color-mix(...)

/* Blue */
.bg-blue-50   → color-mix(#3B82F6 14%, var(--surface))
.text-blue-700 → #93C5FD
.border-blue-200 → rgba(59,130,246,.28)

/* Purple */
.bg-purple-50   → color-mix(#A855F7 14%, var(--surface))
.text-purple-700 → #D8B4FE
.border-purple-200 → rgba(168,85,247,.28)

/* Top product leader (dashboard) */
.top-product-leader → borda/dark gradient

/* Hover fixes */
.hover\:bg-ink-50:hover  → #1E2630
.hover\:bg-ink-100:hover → #1E2630
.hover\:text-ink-950:hover → var(--text)
```

---

## 2. Componentes

### 2.1 Badge — `apps/admin/src/components/ui/Badge.tsx`

| Antes | Depois |
|---|---|
| `bg-[var(--green-50)] text-[var(--accent-text)]` | `bg-green-50 text-green-700` |
| `bg-[var(--ink-100)] text-[var(--text-soft)]` | `bg-ink-100 text-ink-500` |

Motivo: classes Tailwind são capturadas pelas pontes CSS de dark mode; `var()` inline não.

### 2.2 PromotionCard — `apps/admin/src/components/promotions/PromotionCard.tsx`

- `rgba(r,g,b,0.08)` → `color-mix(in srgb, <color> 8%, transparent)`
- `rgba(r,g,b,0.2)` → `color-mix(in srgb, <color> 20%, transparent)`
- `var(--white)` → `var(--surface)` (fundo do card)
- `bg-white` → `bg-ink-50` (fundo do código do cupom)
- Cores fixas `#2563EB` → `#3B82F6` (blue-600), `#E08A1E` → `var(--warning)`

### 2.3 FunnelChart — `apps/admin/src/components/dashboard/FunnelChart.tsx`

**Redesign completo** — removido o modelo anterior de barras horizontais com gradientes SVG.

**Novo modelo:** SVG trapezoidal em formato de funil real:
- Cada etapa é um trapézio com largura proporcional ao volume
- Largura máxima: 280px, altura por etapa: 56px
- Cor: accent na primeira, verde escuro nas seguintes com opacidade decrescente
- Label e contagem + % de conversão centralizados em cada etapa
- Rodapé com conversão total (primeira → última etapa)
- Removeu dependências: `STATUS_COLORS`, `STATUS_GRADIENTS`, animação `slideIn`

---

## 3. Responsividade Mobile

### 3.1 Produtos — `apps/admin/src/app/produtos/page.tsx`

- Header: `flex items-center justify-between` → `flex-col sm:flex-row sm:items-center` + `gap-3`
- Título: `text-3xl` → `text-2xl sm:text-3xl`
- Ações: adicionado `flex-wrap`
- Tabela: `overflow-x-auto` → `overflow-x-hidden md:overflow-x-auto`
- Tabela: `w-full` → `w-full block md:table`
- Thead: `hidden md:table-header-group`
- Tbody: `block md:table-row-group`
- Cada `<tr>`: `block md:table-row` com borda/rounded/shadow em mobile
- Cada `<td>`: `flex md:table-cell` com label visível apenas em mobile (`<div class="md:hidden">`)
- Esqueletos (skeleton loading) também adaptados para mobile

### 3.2 Pedidos — `apps/admin/src/app/pedidos/page.tsx`

- Header: `flex items-center justify-between` → `flex-col sm:flex-row sm:items-center` + `gap-3`
- Ações: adicionado `flex-wrap`

### 3.3 Promoções — `apps/admin/src/app/promocoes/page.tsx`

- Header: `flex items-center justify-between` → `flex-col sm:flex-row sm:items-center` + `gap-3`
- Botões de ação: adicionado `flex-wrap`
- Tabela: mesmo padrão block/md:table com labels mobile (nome, tipo, cupom, desconto, usos, status, ações)

### 3.4 Auditoria — `apps/admin/src/app/auditoria/page.tsx`

- Header: `flex items-center justify-between` → `flex-col sm:flex-row sm:items-center` + `gap-3`
- View toggle: adicionado `flex-wrap`
- Tabela: mesmo padrão block/md:table com labels mobile
- Detalhes expandidos: movidos para fora da `<tr>` aninhada, agora renderizados como `<div>` separado abaixo da tabela (respeitando o layout block do mobile)

---

## 4. API — Config Database

### `apps/api/alembic.ini`
```
sqlalchemy.url = postgresql+asyncpg://fastshopping:fastshopping_secret_2026@.../fastshopping
             → postgresql+asyncpg://thuram:thuram_secret_2026@.../thuram_cell
```

### `apps/api/src/core/config.py`
```python
database_url = "postgresql+asyncpg://fastshopping:.../fastshopping"
            → "postgresql+asyncpg://thuram:.../thuram_cell"
```

---

## Arquivos Alterados

```
apps/admin/src/app/auditoria/page.tsx              (mobile responsivo + detalhes expandidos)
apps/admin/src/app/globals.css                     (dark mode vars + bridges + wildcards)
apps/admin/src/app/pedidos/page.tsx                (header responsivo)
apps/admin/src/app/produtos/page.tsx               (tabela + header mobile)
apps/admin/src/app/promocoes/page.tsx              (tabela + header mobile)
apps/admin/src/components/dashboard/FunnelChart.tsx (redesign completo SVG funil)
apps/admin/src/components/promotions/PromotionCard.tsx (dark mode + color-mix)
apps/admin/src/components/ui/Badge.tsx             (Tailwind classes em vez de var())
apps/api/alembic.ini                               (db credentials)
apps/api/src/core/config.py                        (db credentials)
```
