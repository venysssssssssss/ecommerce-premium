.PHONY: setup dev migrate seed test e2e lint format down logs clean

# ============================================================
# Setup
# ============================================================
setup:
	@echo "🔧 Setting up Thuram Cell..."
	@test -f .env || cp .env.example .env
	@cd apps/api && python3 -m venv .venv && . .venv/bin/activate && pip install -e ".[dev]"
	@cd apps/storefront && npm install
	@cd apps/admin && npm install
	@cd packages/types && npm install
	@cd packages/ui && npm install
	@echo "✅ Setup complete. Run 'make dev' to start."

# ============================================================
# Development
# ============================================================
dev:
	docker compose up -d postgres redis minio meilisearch mailpit
	@sleep 3
	@echo "🚀 Starting API..."
	@cd apps/api && . .venv/bin/activate && uvicorn src.main:app --reload --host 0.0.0.0 --port 8000 &
	@echo "🚀 Starting Worker..."
	@cd apps/api && . .venv/bin/activate && arq src.infrastructure.queue.worker.WorkerSettings &
	@echo "🚀 Starting Storefront..."
	@cd apps/storefront && npm run dev &
	@echo "🚀 Starting Admin..."
	@cd apps/admin && npm run dev &
	@echo "✅ All services running."
	@echo "  Storefront: http://localhost:3000"
	@echo "  Admin:      http://localhost:3001"
	@echo "  API Docs:   http://localhost:8000/docs"
	@echo "  Mailpit:    http://localhost:8025"

dev-docker:
	docker compose up -d
	@echo "✅ All services running via Docker."

# ============================================================
# Database
# ============================================================
migrate:
	@cd apps/api && . .venv/bin/activate && alembic upgrade head

migrate-create:
	@cd apps/api && . .venv/bin/activate && alembic revision --autogenerate -m "$(name)"

seed:
	@cd apps/api && . .venv/bin/activate && python -m src.scripts.seed

# ============================================================
# Testing
# ============================================================
test:
	@cd apps/api && . .venv/bin/activate && pytest tests/ -v
	@cd apps/storefront && npm run test
	@cd apps/admin && npm run test

test-api:
	@cd apps/api && . .venv/bin/activate && pytest tests/ -v

test-e2e:
	@cd tests/e2e && npx playwright test

# ============================================================
# Code Quality
# ============================================================
lint:
	@cd apps/api && . .venv/bin/activate && ruff check . && mypy src/
	@cd apps/storefront && npm run lint
	@cd apps/admin && npm run lint

format:
	@cd apps/api && . .venv/bin/activate && ruff format .
	@cd apps/storefront && npm run format
	@cd apps/admin && npm run format

# ============================================================
# Operations
# ============================================================
down:
	docker compose down

logs:
	docker compose logs -f

clean:
	docker compose down -v
	@rm -rf apps/api/.venv apps/storefront/node_modules apps/admin/node_modules
	@echo "🧹 Cleaned up."
