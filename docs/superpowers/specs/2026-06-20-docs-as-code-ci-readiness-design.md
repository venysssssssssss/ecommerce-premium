# Docs-as-code, CI Readiness, and Developer Onboarding Design

## Context

FAST SHOPPING / FastShopping is a multi-app ecommerce monorepo:

- `apps/api`: FastAPI + SQLAlchemy + Alembic + PostgreSQL + Redis + worker queue.
- `apps/storefront`: Next.js storefront.
- `apps/admin`: Next.js admin SaaS panel.
- `packages/types`, `packages/ui`, `packages/config`: shared TypeScript packages.
- `infra/`: Docker, Caddy, Kubernetes, Postgres, observability.
- `.github/workflows/`: CI pipelines.

Existing docs exist, but they are not a complete docs-as-code system. README gives quick start, but seed and new-developer path are incomplete. Architecture/database docs are shallow versus current models/routes/services. CI workflows also do not match current dependency layout and lint/test contracts.

## Goals

1. Make project ready for new developers to onboard quickly and safely.
2. Create docs-as-code foundation: docs are versioned, generated where useful, and validated in CI.
3. Document API, architecture, database, QA, and development flows with real repo paths and commands.
4. Add complete Mermaid architecture/database diagrams in Markdown.
5. Update main README with exact database seed workflow.
6. Fix CI workflows so all checks can run without interactive prompts or wrong dependency paths.
7. Keep changes low-risk and aligned with current contracts.
8. Commit work in organized commits.

## Non-goals

- No product feature changes.
- No broad backend refactor.
- No migration rewrite.
- No dependency-heavy docs site unless needed later.
- No destructive database commands except documented developer reset/seed flow.

## Selected approach

Use Markdown-first docs-as-code with lightweight Python validation and OpenAPI generation.

Trade-offs:

- Lower maintenance than MkDocs/Docusaurus.
- Stronger guarantees than manual Markdown-only docs.
- Keeps CI fast and repo-native.
- Can evolve into published docs site later without throwing content away.

## Documentation architecture

Create or update these docs:

- `README.md`: main portal, quick start, exact seed step-by-step, service URLs, credentials, validation commands.
- `docs/README.md`: docs index and contribution rules.
- `docs/api/overview.md`: API surface, auth, tenancy, OpenAPI generation, endpoint groups.
- `docs/api/openapi.json`: generated from FastAPI app in development/test mode.
- `docs/architecture/overview.md`: complete Mermaid diagrams for system context, containers, request flows, checkout, async worker, deploy topology.
- `docs/database/schema.md`: real table inventory from SQLAlchemy models, schema ownership, ERD Mermaid, migrations, seed behavior.
- `docs/development/getting-started.md`: developer setup, env, local services, run commands, common pitfalls.
- `docs/development/testing.md`: API/frontend/e2e test map and safe command order.
- `docs/qa/strategy.md`: QA gates, a11y/visual, smoke, CI mapping.
- `docs/development/contributing.md`: contribution workflow, branch/commit/test/doc expectations.

## Docs-as-code tooling

Add small scripts under `scripts/`:

- `scripts/generate_openapi.py`
  - Imports `apps.api.src.main:app` with `ENVIRONMENT=development` unless already set.
  - Writes deterministic JSON to `docs/api/openapi.json`.
  - Fails with actionable error if app cannot import.

- `scripts/validate_docs.py`
  - Validates important doc files exist.
  - Validates Markdown links that point to local files.
  - Validates Mermaid fences are structurally closed.
  - Validates `docs/api/openapi.json` is valid JSON and includes `/api/v1` paths.
  - Avoids external network.

Add Makefile targets:

- `make docs-generate`: generate OpenAPI.
- `make docs-check`: generate OpenAPI and validate docs.

## CI design

Align CI to current repo contract instead of inventing stricter behavior:

- Node dependencies install from root `package-lock.json` because app-level package locks do not exist.
- Frontend lint must not call interactive `next lint`. Use `tsc` and tests now; optional ESLint config can come later.
- Backend lint uses current `make lint`/targeted ruff policy, not stricter full `apps/api/` policy that currently fails on existing debt.
- Backend unit tests must pass; rate limiter tests should match current design or implementation should preserve test expectations without disabling production rate limiting.
- Add docs check job or step so generated docs stay current.
- Keep both workflows valid: `.github/workflows/ci.yml` and `.github/workflows/admin-saas-ci.yml`.

## Validation plan

Run local validation before final commit:

- `make docs-check`
- `apps/api/.venv/bin/python -m pytest apps/api/src/tests/unit/ -q --tb=short`
- `npm run typecheck --workspace @fastshopping/admin`
- `npm test --workspace @fastshopping/admin`
- `npm run typecheck --workspace @fastshopping/storefront`
- `npm test --workspace @fastshopping/storefront`
- Workflow syntax inspection by reading YAML and matching commands to local commands.

If Docker/integration/E2E are unsafe or destructive, document limits. Avoid running integration tests against shared local `fastshopping` without explicit reset approval because fixtures drop tables.

## Risks and mitigations

| Risk | Mitigation |
|---|---|
| Docs drift again | `make docs-check` and CI docs check |
| OpenAPI import depends on env | script sets safe defaults and uses local app import |
| Mermaid syntax hard to fully validate without renderer | validate fences locally; keep diagrams simple and Markdown-compatible |
| CI over-tightened | align to current Makefile and passing local commands |
| Test DB destructive behavior | document safe order and avoid integration run unless explicitly intended |
| Frontend lint debt hidden | make CI honest: typecheck + tests now; document ESLint as future hardening |

## Success criteria

- README teaches exact database seed flow from clean local setup.
- Docs cover API, architecture, database, QA, development, contributing.
- Mermaid diagrams exist and explain full system paths.
- OpenAPI JSON generated and validated.
- CI workflows no longer use app-level missing locks or interactive lint.
- Local changed-path validation passes or known limits are explicit.
- Work committed in organized commits.
