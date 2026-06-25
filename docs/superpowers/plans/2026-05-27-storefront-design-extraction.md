# Storefront Design Extraction Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Create a separate design-only storefront app that preserves the existing storefront UI stack while replacing backend integrations with local mocks.

**Architecture:** Copy the current `apps/storefront` app into `apps/storefront-design`, internalize the shared `@fastshopping/ui` and `@fastshopping/types` source it depends on, then replace live API/network usage with local mock-backed adapters and server-safe mock catalog helpers.

**Tech Stack:** Next.js 14 App Router, React 18, Tailwind CSS, React Query, Zustand, Vitest, TypeScript

---

## File Structure

- New app root: `apps/storefront-design/`
- Localized shared types: `apps/storefront-design/src/vendor/fastshopping-types/index.ts`
- Localized shared UI: `apps/storefront-design/src/vendor/fastshopping-ui/*`
- Mock data/services: `apps/storefront-design/src/mocks/*`
- Patched runtime adapter: `apps/storefront-design/src/lib/api.ts`
- Updated server pages/layout metadata: `apps/storefront-design/src/app/**/*`
- Extracted app tests: `apps/storefront-design/src/__tests__/*`

## Task 1: Create the extracted app baseline

**Files:**
- Create: `apps/storefront-design/**` by copying from `apps/storefront/**`
- Modify: `apps/storefront-design/package.json`
- Modify: `apps/storefront-design/tsconfig.json`
- Modify: `apps/storefront-design/vitest.config.ts`
- Modify: `apps/storefront-design/next.config.js`

- [ ] Copy `apps/storefront` to `apps/storefront-design`
- [ ] Rename the package to `@fastshopping/storefront-design`
- [ ] Keep the same scripts, but move the design app dev/start port away from the current storefront
- [ ] Repoint TypeScript/Vitest path aliases for `@fastshopping/types` and `@fastshopping/ui` to local vendored files
- [ ] Remove backend rewrite dependency from `next.config.js`

## Task 2: Internalize shared UI and shared types

**Files:**
- Create: `apps/storefront-design/src/vendor/fastshopping-types/index.ts`
- Create: `apps/storefront-design/src/vendor/fastshopping-ui/*`
- Modify: `apps/storefront-design/tailwind.config.ts`

- [ ] Copy the current `packages/types/src/index.ts` into the extracted app
- [ ] Copy the current `packages/ui/src/*` into the extracted app
- [ ] Update Tailwind content scanning so the design app only scans its own vendored UI source

## Task 3: Add failing tests for the local mock contract

**Files:**
- Create: `apps/storefront-design/src/__tests__/api.test.ts`
- Create: `apps/storefront-design/src/__tests__/mock-catalog.test.ts`

- [ ] Replace the old fetch-oriented API tests with tests that assert local mock behavior for catalog reads, cart creation, and mock checkout flow
- [ ] Run the new extracted-app tests and confirm they fail for missing mock implementation

## Task 4: Implement mock-backed frontend data layer

**Files:**
- Create: `apps/storefront-design/src/mocks/catalog.ts`
- Create: `apps/storefront-design/src/mocks/runtime.ts`
- Modify: `apps/storefront-design/src/lib/api.ts`

- [ ] Add static mock categories, products, reviews seed data, and order seed data
- [ ] Implement local helpers for list/detail filtering, sorting, pagination, and featured products
- [ ] Implement a local API adapter matching the storefront’s current `api.get/post/patch/delete` usage
- [ ] Persist auth/cart/review/order state locally where needed for visual iteration
- [ ] Re-run the targeted tests and confirm they pass

## Task 5: Remove live network dependencies from pages

**Files:**
- Modify: `apps/storefront-design/src/app/page.tsx`
- Modify: `apps/storefront-design/src/app/produtos/[slug]/layout.tsx`
- Modify: `apps/storefront-design/src/app/checkout/[cartId]/page.tsx`

- [ ] Replace home page server fetches with server-safe mock catalog helpers
- [ ] Replace product metadata fetches with server-safe mock product lookup
- [ ] Replace CEP external lookup with local demo autofill behavior suitable for design work
- [ ] Keep route and UI structure intact

## Task 6: Validate the extracted app

**Files:**
- Verify: `apps/storefront-design/src/__tests__/*`
- Verify: `apps/storefront-design/package.json`

- [ ] Run extracted-app Vitest coverage relevant to the mock adapter and migrated UI tests
- [ ] Run extracted-app typecheck
- [ ] Inspect git diff to confirm the original `apps/storefront` app was not modified unnecessarily
