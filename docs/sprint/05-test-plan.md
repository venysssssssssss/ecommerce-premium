# 05 — Plano de Testes

## Pirâmide

| Camada | Ferramenta | Cobertura alvo |
|--------|-----------|----------------|
| Unit API | pytest | ≥ 80% domain + services |
| Integração API | pytest + httpx + Postgres test container | endpoints admin CRUD + RBAC |
| Unit Web | vitest + RTL | hooks, components UI |
| E2E | Playwright | jornadas críticas |

## Suites pytest novas

- `tests/api/admin/test_products_crud.py` — create, list filtros, bulk, duplicate.
- `tests/api/admin/test_orders_status.py` — transições válidas/inválidas, refund stub.
- `tests/api/admin/test_inventory_adjustments.py` — entrada/saída/correção + audit.
- `tests/api/admin/test_categories_tree.py` — reorder, parent move, delete bloqueado.
- `tests/api/admin/test_customers.py` (novo endpoint).
- `tests/api/admin/test_rbac.py` — matriz role × permission por endpoint.
- `tests/api/admin/test_audit_filters.py`.
- `tests/api/admin/test_settings.py`.

## Suites vitest

- `Sidebar.test.tsx` — gating por permissão.
- `StoreSwitcher.test.tsx`.
- `ProductForm.test.tsx` — Zod, slug auto, dirty-state.
- `BulkActions.test.tsx`.

## E2E Playwright (apps/admin/tests/e2e)

1. `login-and-switch-store.spec.ts`
2. `create-edit-publish-product.spec.ts`
3. `bulk-archive-products.spec.ts`
4. `order-status-flow.spec.ts`
5. `promotion-and-coupon.spec.ts`
6. `inventory-adjustment.spec.ts`
7. `audit-trail.spec.ts`
8. `rbac-gating.spec.ts` (login como viewer, ações ocultas)

## Dados de Seed

`apps/api/src/scripts/seed.py` precisa garantir:
- 2 lojas, 3 usuários (owner/manager/viewer).
- 20 produtos, 5 categorias, 3 marcas.
- 10 pedidos com status variados.
- 2 promoções + 2 cupons.

## CI Gates

- `ruff check` PASS.
- `mypy --strict` PASS nos pacotes core.
- `tsc --noEmit` PASS.
- `pytest -q` PASS.
- `vitest run` PASS.
- `playwright test --project=chromium` smoke PASS.
- Migrações: `alembic upgrade head` em DB limpo, depois `alembic downgrade -1 && upgrade head`.

## Performance Gates

- p95 `GET /admin/products?per_page=20` < 300ms (dataset 1k).
- p95 `GET /admin/dashboard` < 500ms.
- Bundle admin `_app` < 350 KB gzip.
