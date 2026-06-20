# Storefront Design Extraction

**Date**: 2026-05-27  
**Status**: Approved  
**Approach**: Extract a design-only storefront into a separate app folder while preserving the current Next.js/Tailwind stack.

## Goal

Create a separate folder that contains only the storefront frontend so design refactors can happen safely without coupling to the production storefront or backend APIs.

## Scope

The extracted app must include all current visual storefront routes:

- Home
- Product listing
- Product detail
- Cart
- Checkout
- Login
- Registration
- My account
- Order tracking

## Architecture

The new app will live in its own folder inside the monorepo and keep the current storefront stack:

- Next.js App Router
- Tailwind CSS
- React Query
- Zustand
- Vitest

To keep the app design-only and low-risk:

- backend rewrites will be removed
- runtime API calls will be replaced with local mock adapters
- shared `@fastshopping/ui` and `@fastshopping/types` dependencies used by the storefront will be internalized inside the extracted app
- visual routing and component structure will stay as close as possible to the existing storefront

## File Strategy

### New app

Create a dedicated app folder:

- `apps/storefront-design/`

### Reused source

Copy the current storefront app as the baseline, then patch only the parts needed to make it standalone for design work.

### Internalized shared code

Vendor the minimum shared code needed by the storefront into the extracted app:

- `@fastshopping/ui`
- `@fastshopping/types`

This preserves current imports and avoids forcing design work to depend on the rest of the monorepo.

## Data and Integrations

### Mock catalog data

Static mock catalog data will back:

- home highlights
- category grid
- product list
- product detail
- metadata generation for product pages

### Mock interaction layer

The extracted app will implement a local API-compatible adapter for:

- authentication
- cart creation and updates
- coupon simulation
- shipping simulation
- checkout start and completion
- reviews
- account orders and order tracking

### Persistence

For design iteration convenience, cart/auth/review/order state can persist locally in browser storage where useful.

## Behavioral Boundaries

The extracted app is intentionally not production-connected. It is acceptable for it to:

- use static mock content
- simulate checkout and order history
- simulate login/register flows
- avoid external network calls for normal operation

The extracted app must still feel complete enough for visual refactoring across the full storefront journey.

## Validation

Validation should focus on the extracted app itself:

- targeted Vitest coverage for the local mock API/data behavior
- existing storefront UI tests migrated where still valid
- app-local typecheck

## Risks and Mitigations

### Risk: over-coupling to the original storefront

Mitigation: copy once, then internalize shared UI/types and replace API entrypoints locally.

### Risk: design app drifts too far from the real storefront

Mitigation: preserve route/component structure and change only data/integration boundaries.

### Risk: hidden backend dependencies remain

Mitigation: search all fetch/API usage and replace them with local mock-backed paths.
