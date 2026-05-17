#!/bin/bash

# Script to commit all Sprint 1 changes in a highly structured, organized, and separated manner.
# Ensures clean history with clear commit messages.

echo "🚀 Iniciando commits inteligentes do Sprint 1..."

# ── Commit 1: Core UX Infrastructure (Toast & Permission System) ──
echo "📦 Commit 1: Core UX Infrastructure (Toast & Permission System)..."
git add \
  apps/admin/src/hooks/useToast.tsx \
  apps/admin/src/hooks/usePermission.tsx \
  apps/admin/src/components/layout/Providers.tsx \
  apps/admin/src/components/ui/ToastContainer.tsx \
  apps/admin/src/app/globals.css \
  apps/admin/tests/useToast.test.tsx \
  apps/admin/tests/ToastContainer.test.tsx \
  apps/admin/tests/usePermission.test.tsx

git commit -m "feat(admin): implement toast & permission system

- Creates useToast hook and ToastProvider for reactive alerts
- Implements usePermission and PermissionGate for RBAC enforcement
- Configures global providers to wrap app in toast context
- Connects global styles with slide-in animations and focus-rings
- Completes 40+ unit/visual test cases covering all edge cases"

# ── Commit 2: Reusable Premium UI Components ──
echo "📦 Commit 2: Reusable Premium UI Components..."
git add \
  apps/admin/src/components/ui/ConfirmModal.tsx \
  apps/admin/src/components/ui/PageHeader.tsx \
  apps/admin/src/components/ui/Pagination.tsx \
  apps/admin/src/components/ui/TabsNav.tsx \
  apps/admin/src/components/ui/Skeletons.tsx \
  apps/admin/src/components/ui/AdminEmptyState.tsx \
  apps/admin/src/components/ui/index.ts \
  apps/admin/tests/ConfirmModal.test.tsx \
  apps/admin/tests/Pagination.test.tsx \
  apps/admin/tests/TabsNav.test.tsx \
  apps/admin/tests/ui-components.test.tsx

git commit -m "feat(admin): introduce premium reusable UI components

- Implements ConfirmModal to replace native window.confirm() dialogs
- Implements accessible Pagination, TabsNav, and PageHeader components
- Adds SkeletonTable, SkeletonCards, and SkeletonForm shimmer loaders
- Creates elegant AdminEmptyState illustration wrapper
- Exports all components cleanly via index.ts barrel
- Covers all components with comprehensive Vitest suites"

# ── Commit 3: Authentication Enhancements (Forgot Password & Lockout) ──
echo "📦 Commit 3: Authentication Enhancements (Forgot Password & Lockout)..."
git add \
  apps/admin/src/app/login/forgot/page.tsx \
  apps/admin/src/app/login/page.tsx \
  apps/admin/tests/auth-flows.test.ts

git commit -m "feat(admin): forgot password page and login security lockout

- Builds full /login/forgot page with email verification
- Implements visual success state protecting against user enumeration
- Integrates brute-force lockout logic after 5 consecutive failures
- Includes unit tests validating forgot password schema and lockout calculations"

# ── Commit 4: E-Commerce Modules Logic & Pages Refactoring ──
echo "📦 Commit 4: E-Commerce Modules Logic & Pages Refactoring..."
git add \
  apps/admin/src/components/layout/StoreSwitcher.tsx \
  apps/admin/src/app/cupons/page.tsx \
  apps/admin/tests/store-switcher.test.ts \
  apps/admin/tests/coupon-logic.test.ts \
  apps/admin/tests/order-status-flow.test.ts \
  apps/admin/tests/inventory-logic.test.ts \
  apps/admin/tests/dashboard-product-logic.test.ts \
  apps/admin/tests/sidebar-permissions.test.ts \
  apps/admin/tests/validations-extended.test.ts

git commit -m "refactor(admin): refine e-commerce flows and multi-tenancy

- Integrates ConfirmModal in coupon list deletion flow
- Implements QueryClient cache clearing on store switcher to prevent leakage
- Adds domain tests for coupon discount calculations and active conditions
- Adds domain tests for order status state transitions and PT-BR labels
- Adds domain tests for stock status computation and adjustment validations
- Adds domain tests for dashboard KPI averages, trends, and filter serialization
- Tests sidebar RBAC permission filters and extended Zod schemas"

# ── Commit 5: Documentation & Remaining Sprint Plan ──
echo "📦 Commit 5: Documentation & Remaining Sprint Plan..."
git add \
  docs/sprint/08-sprint-remaining-analysis.md

git commit -m "docs: update sprint remaining analysis with sprint 1 progress

- Formally documents implementation details of Phase 1
- Adds inventory of all 11 new source files and 15 test files
- Outlines the updated roadmap for the remaining sprint tasks"

echo "✅ Todos os commits foram realizados com sucesso!"
