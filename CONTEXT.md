# FastShopping — Session Context

## Current Task
Sprints S0–S5 executed and green (S6 prod-ready skipped by request): E2E 44/44 desktop+mobile, unit 153, integration 84, vitest 329, builds + docs-check OK.

## Key Decisions
- `make e2e` runs storefront suite against canonical demo DB (`fastshopping`), never dev `.env` DB; seed identity pinned (admin@fastshopping.com.br / fast-shopping).
- Admin dark-mode bridge kept (visual-safe); brand hexes now single-source in packages/ui (`FastShoppingBrand`) consumed by both tailwind configs + tokens.
- E2E configs consolidated 4→3: unified admin config (granular+journeys projects, 176 tests); visual suite stays isolated by design.

## Next Steps
- Run admin E2E suite end-to-end against live stack (config validated, 176 tests discovered, not yet full-run).
- Deferred: apple-icon PNG, ESLint hard gate, S6 prod-ready (compose override, Alertmanager, backups drill).
