# Sprint 07 — Performance, A11y, QA & E2E

**Prioridade:** P1 (gate de qualidade pré-launch) · **Duração:** ~1–2 semanas · **Depende de:** 01–06

## Objetivo
Provar qualidade de produção em toda a aplicação: performance, acessibilidade, suíte E2E verde
e código limpo. É o portão antes do go-live.

## Escopo

### 1. Performance & A11y
- [ ] Lighthouse ≥90 perf/a11y/SEO no storefront (3 templates) e admin.
- [ ] Sem FOUC de tema, imagens otimizadas, bundles dentro do budget.

### 2. E2E & cross-browser
- [ ] Playwright 100% verde desktop + mobile (corrigir routing admin via caddy, não porta direta).
- [ ] Cross-browser incl. Safari real; Apple OAuth testado.
- [ ] Regressão visual light+dark em 360/768/1280.
- [ ] Cobrir fluxos faltantes: recuperação de carrinho abandonado, webhook test, live preview, bulk ops, editor de template de email.

### 3. Código & i18n
- [ ] i18n PT-BR centralizado (textos hoje dispersos).
- [ ] `ruff check` + `mypy` limpos na API (zerar débito de lint pré-existente).
- [ ] Resolver testes flaky de `useToast` (fake-timer/userEvent).

### 4. CI
- [ ] Gates Lighthouse + E2E + lint no CI (branch `master`).

## Arquivos-alvo
- `apps/storefront/e2e/**`, `apps/admin/e2e/**`, configs Playwright
- `apps/api/src/**` (lint/type fixes), `pyproject.toml`/`ruff` config
- `.github/workflows/**` (CI gates), arquivos de i18n

## Quality Gate
- [ ] CI **todo verde**: unit + E2E desktop/mobile + lint + type + Lighthouse.
- [ ] Lighthouse ≥90 nas 4 categorias para storefront e admin.
- [ ] 0 testes flaky reincidentes.
