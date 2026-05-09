# Testing Guide

## Backend Tests (Pytest)

```bash
# All tests
cd apps/api && pytest tests/ -v

# Watch mode
cd apps/api && ptw

# With coverage
cd apps/api && pytest tests/ --cov=src --cov-report=html

# Specific test file
cd apps/api && pytest tests/unit/domain/test_catalog.py -v
```

## Frontend Tests (Vitest)

```bash
# Storefront
cd apps/storefront && npm test

# Admin
cd apps/admin && npm test
```

## E2E Tests (Playwright)

```bash
# Install browsers first
cd tests/e2e && npx playwright install

# Run E2E
make e2e

# Debug mode
cd tests/e2e && npx playwright test --debug
```

## Linting & Formatting

```bash
# All
make lint
make format

# Backend only
cd apps/api && ruff check . && mypy src/

# Frontend only
cd apps/storefront && npm run lint
cd apps/admin && npm run lint
```
