.PHONY: setup dev dev-docker migrate migrate-create reset-db-schema seed docs-generate docs-check test test-api test-e2e e2e lint format down logs clean

ROOT := $(CURDIR)
API_DIR := apps/api
API_VENV := $(API_DIR)/.venv
API_BIN := $(API_VENV)/bin
API_ENV := PYTHONPATH=$(ROOT)
NPM ?= npm
DOCKER_COMPOSE ?= docker compose
# Canonical demo DB for browser E2E — matches API config default + seed creds.
E2E_DATABASE_URL ?= postgresql+asyncpg://fastshopping:fastshopping_secret_2026@localhost:5432/fastshopping

# ============================================================
# Setup
# ============================================================
setup:
	@echo "🔧 Setting up FAST SHOPPING..."
	@test -f .env || cp .env.example .env
	@test -d $(API_VENV) || python3 -m venv $(API_VENV)
	@$(API_BIN)/pip install -e "$(API_DIR)[dev]"
	@cd apps/storefront && $(NPM) install
	@cd apps/admin && $(NPM) install
	@cd packages/types && $(NPM) install
	@cd packages/ui && $(NPM) install
	@echo "✅ Setup complete. Run 'make dev' to start."

# ============================================================
# Development
# ============================================================
dev:
	@$(DOCKER_COMPOSE) stop api worker storefront admin caddy >/dev/null 2>&1 || true
	$(DOCKER_COMPOSE) up -d postgres redis minio meilisearch mailpit
	@sleep 3
	@echo "🚀 Starting API..."
	@$(API_ENV) $(API_BIN)/uvicorn apps.api.src.main:app --reload --host 0.0.0.0 --port 8000 &
	@echo "🚀 Starting Worker..."
	@$(API_ENV) $(API_BIN)/arq apps.api.src.infrastructure.queue.worker.WorkerSettings &
	@echo "🚀 Starting Storefront..."
	@cd apps/storefront && $(NPM) run dev &
	@echo "🚀 Starting Admin..."
	@cd apps/admin && $(NPM) run dev &
	@echo "✅ All services running."
	@echo "  Storefront: http://localhost:3000"
	@echo "  Admin:      http://localhost:3001"
	@echo "  API Docs:   http://localhost:8000/docs"
	@echo "  Mailpit:    http://localhost:8025"

dev-docker:
	$(DOCKER_COMPOSE) up -d
	@echo "✅ All services running via Docker."

# ============================================================
# Database
# ============================================================
migrate:
	@cd $(API_DIR) && PYTHONPATH=$(ROOT) .venv/bin/alembic upgrade head

migrate-create:
	@[ -n "$(name)" ] || (echo "Usage: make migrate-create name='describe change'" >&2; exit 2)
	@cd $(API_DIR) && PYTHONPATH=$(ROOT) .venv/bin/alembic revision --autogenerate -m "$(name)"

reset-db-schema:
	@echo "⚠️  Resetting development database schema (destructive)."
	@$(API_ENV) $(API_BIN)/python -m apps.api.src.scripts.reset_schema
	@cd $(API_DIR) && PYTHONPATH=$(ROOT) .venv/bin/alembic upgrade head

seed: reset-db-schema
	@$(API_ENV) $(API_BIN)/python -m apps.api.src.scripts.seed
	@$(DOCKER_COMPOSE) ps --services --filter "status=running" | grep -qx api && $(DOCKER_COMPOSE) restart api worker >/dev/null || true

# ============================================================
# Documentation
# ============================================================
docs-generate:
	@$(API_ENV) $(API_BIN)/python scripts/generate_openapi.py

docs-check: docs-generate
	@$(API_ENV) $(API_BIN)/python scripts/validate_docs.py

# ============================================================
# Testing
# ============================================================
test:
	@set -e; trap '$(MAKE) --no-print-directory -C $(ROOT) seed >/dev/null' EXIT; \
		$(API_ENV) $(API_BIN)/pytest -v $(API_DIR)/src/tests; \
		cd apps/storefront && $(NPM) run test; \
		cd ../admin && $(NPM) run test

test-api:
	@set -e; trap '$(MAKE) --no-print-directory -C $(ROOT) seed >/dev/null' EXIT; \
		$(API_ENV) $(API_BIN)/pytest -v $(API_DIR)/src/tests

test-e2e:
	@$(MAKE) --no-print-directory dev-docker
	@cd apps/admin && CI=1 npx playwright test e2e/01-login.spec.ts -g "rejects invalid credentials|forgot password link navigates"

# Storefront E2E: runs against the canonical demo seed in the `fastshopping`
# database (never the developer's .env DB), so credentials/brand match specs.
e2e:
	@$(DOCKER_COMPOSE) up -d postgres redis
	@export DATABASE_URL="$(E2E_DATABASE_URL)"; \
		export ADMIN_EMAIL="admin@fastshopping.com.br"; \
		export STORE_NAME="FastShopping"; \
		export STORE_SLUG="fast-shopping"; \
		export PYTHONPATH=$(ROOT); \
		$(MAKE) --no-print-directory seed; \
		cd $(ROOT)/tests/e2e && CI= $(NPM) exec --prefix $(ROOT) playwright test --config=playwright.config.ts

# ============================================================
# Code Quality
# ============================================================
lint:
	@cd $(API_DIR) && PYTHONPATH=$(ROOT) .venv/bin/ruff check src --exclude src/tests --ignore E501,E701,UP042,B007,F841,E402,B904,I001,F401
	@cd apps/storefront && $(NPM) run typecheck
	@cd apps/admin && $(NPM) run typecheck
	@cd packages/types && $(NPM) run typecheck

format:
	@cd $(API_DIR) && PYTHONPATH=$(ROOT) .venv/bin/ruff format src
	@cd apps/storefront && $(NPM) run format
	@cd apps/admin && $(NPM) run format

# ============================================================
# Operations
# ============================================================
down:
	$(DOCKER_COMPOSE) down

logs:
	$(DOCKER_COMPOSE) logs -f

clean:
	$(DOCKER_COMPOSE) down -v
	@rm -rf $(API_VENV) apps/storefront/node_modules apps/admin/node_modules packages/ui/node_modules node_modules
	@echo "🧹 Cleaned up."
