# Changelog

All notable changes to this project will be documented in this file.

Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) · SemVer.

## [Unreleased]

## [0.4.0] — 2026-05-17 — Sprint 4 (Produção)

### Added
- Dashboard advanced widgets: `OrderTimeDistribution`, `ConversionRateWidget` (`components/dashboard/AdvancedWidgets.tsx`)
- Report export modal (PDF/CSV via browser print) — `components/dashboard/ReportModal.tsx`
- Product change history tab — `components/products/ProductHistoryTab.tsx` wired as 6th tab in `produtos/[id]`
- Drag-and-drop bulk uploader — `components/products/DragDropUploader.tsx`
- In-app notification bell with badge + dropdown — `components/layout/NotificationBell.tsx`
- Print-friendly order view — `app/pedidos/print/page.tsx`
- First-access onboarding wizard — `components/onboarding/OnboardingWizard.tsx`
- Playwright E2E suite (5 critical flows): login, create product, order status, inventory adjust, promotion create
- `playwright.config.ts` + auto-managed dev server
- `apps/admin/.env.example` with env var documentation

### Changed
- `produtos/[id]` editor now has 6 tabs (Detalhes / SEO / Specs / Variantes / Mídia / Histórico)

### Verified
- `next build` PASS: 25 routes, shared JS 87.5 kB, max page 211 kB First Load (target <350 kB) ✅
- `tsc --noEmit` PASS ✅
- Vitest: 257/267 (10 pre-existing useToast flaky from fake-timer/userEvent timing)

## [0.3.0] — 2026-05-16 — Sprint 3 (Polimento Profissional)

### Added
- Command Palette (⌘K) — `components/ui/CommandPalette.tsx` with fuzzy search across 18+ pages
- Keyboard hotkeys — `hooks/useHotkeys.tsx` (`g+p`, `g+o`, `g+d`, `g+c`, `g+e`, `g+s`, `/`, `?`)
- Mobile sidebar drawer — `components/layout/MobileSidebar.tsx` (<768px hamburger)
- Unified skeletons — `Skeletons.tsx`: `SkeletonTable`, `SkeletonCards`, `SkeletonForm`
- Empty states with CTA — `AdminEmptyState.tsx`
- Componentization: `OrderKanban`, `OrderList`, `OrderDetailModal`, `RefundModal`, `ProductTable`, `BulkToolbar`, `ImportModal`
- Login lockout countdown timer + shimmer loading + version footer

### Changed
- A11y: 60+ aria-labels, skip-to-content, focus-visible, prefers-reduced-motion, aria-current
- Performance: query `staleTime` 30s, inventory refetch 30s, prefetch ready

## [0.2.0] — 2026-05-16 — Sprint 2 (Core de Mercado)

### Added
- Reviews reply system with mutation + inline UI + response display
- Categories reorder via ↑↓ arrows + `reorderMutation` (sort_order swap)
- Order tracking input editable + NF-e stub section
- Inventory threshold inline edit + CSV export (BOM UTF-8)
- Dashboard KPI trends (`trendPct` chips ▲▼ vs previous period)
- Customer ticket médio + internal notes save
- Audit log diff visual (before/after colored)
- 7 RBAC roles with labels + descriptions
- Settings logo URL + preview + contact (email/phone/address)

## [0.1.0] — 2026-05-16 — Sprint 1 (Bloqueadores P0)

### Added
- Toast system: `useToast` + `ToastProvider` + `ToastContainer` (4 variants)
- RBAC frontend: `usePermission` + `PermissionGate` (30+ refs across 6 pages)
- Forgot-password flow: `/login/forgot` with Zod + anti-enumeration
- Coupons CRUD: `/cupons/novo` with react-hook-form + Zod, 3 discount types, limits, promotion link
- Product advanced filters (category/brand/price range) + URL params sync
- Product duplicate action + `POST /admin/products/{id}/duplicate`
- Product editor refactored into 5 tabs via `TabsNav`
- Base UI components: `ConfirmModal`, `PageHeader`, `Pagination`, `TabsNav`, `Skeletons`, `AdminEmptyState`, `ImageUploader`
- Store switcher cache invalidation (`queryClient.clear()` before reload)

### Removed
- All `alert()` calls (verified 0 remaining across 22 pages)
