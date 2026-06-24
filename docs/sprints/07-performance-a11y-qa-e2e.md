# Sprint 07 — Performance, A11y, QA & E2E

**Prioridade:** P1 (gate de qualidade pré-launch) · **Duração:** ~1–2 semanas · **Depende de:** 01–06

## Objetivo
Provar qualidade de produção em toda a aplicação: performance, acessibilidade, suíte E2E verde
e código limpo. É o portão antes do go-live.

## Escopo

> **Status 2026-06-24:** entregue o item de backend totalmente automatizável — **API ruff + mypy
> ZERO** (era 64 ruff + 27 mypy). Resto é frontend/E2E/manual (Lighthouse, Safari, CI) — ver notas.

### 1. Performance & A11y
- [ ] Lighthouse ≥90 perf/a11y/SEO no storefront (3 templates) e admin. *(manual M7.1 — exige rodar lhci no app servido)*
- [ ] Sem FOUC de tema, imagens otimizadas, bundles dentro do budget. *(frontend; FOUC já tratado em sprints anteriores via SSR theme hook)*

### 2. E2E & cross-browser
- [ ] Playwright 100% verde desktop + mobile (corrigir routing admin via caddy). *(E2E infra — frontend)*
- [ ] Cross-browser incl. Safari real; Apple OAuth testado. *(manual M7.2 — exige macOS/device farm + Apple Developer)*
- [ ] Regressão visual light+dark em 360/768/1280. *(tooling de visual regression — frontend)*
- [ ] Cobrir fluxos faltantes: carrinho abandonado, webhook test, live preview, bulk ops, editor email. *(E2E — frontend)*

### 3. Código & i18n
- [ ] i18n PT-BR centralizado (textos hoje dispersos). *(refactor frontend — grande)*
- [x] `ruff check` + `mypy` limpos na API (zerar débito de lint pré-existente). *(FEITO: 64→0 ruff, 27→0 mypy; 228 testes verdes)*
- [~] Resolver testes flaky de `useToast` (fake-timer/userEvent). *(frontend; backend tem 7 warnings de async-mark em testes sync de promo-engine — trivial, pendente)*

### 4. CI
- [ ] Gates Lighthouse + E2E + lint no CI (branch `master`). *(GitHub Actions — secrets manuais M7.4; gate de lint agora viável: ruff+mypy zero)*

## Arquivos-alvo
- `apps/storefront/e2e/**`, `apps/admin/e2e/**`, configs Playwright
- `apps/api/src/**` (lint/type fixes), `pyproject.toml`/`ruff` config
- `.github/workflows/**` (CI gates), arquivos de i18n

## Quality Gate
- [~] CI **todo verde**: unit + E2E desktop/mobile + lint + type + Lighthouse. *(lint+type+unit verdes localmente; E2E/Lighthouse no CI = manual M7.4)*
- [ ] Lighthouse ≥90 nas 4 categorias para storefront e admin. *(manual M7.1)*
- [~] 0 testes flaky reincidentes. *(corrigido flaky `test_stripe_webhook`; restam 7 warnings async-mark + useToast frontend)*

## Notas de implementação (2026-06-24)
- **FEITO (backend, 100% automatizável):** `ruff check src` 64→0, `mypy src` 27→0 (149 arquivos), 228 testes verdes.
- **Bugs latentes corrigidos no processo:** `auth.py` retornava `HTTPException` em vez de `raise` (accept-invite quebrado); `customers.py` `row.count` colidia com método `Row.count` (endpoint 500); `assisted_sales.py` deref de estoque `None`; `MelhorEnvioProvider(**kwargs)` tipado errado.
- **Pendente (frontend/manual):** Lighthouse (M7.1), Safari+Apple OAuth (M7.2), E2E Playwright + caddy routing, regressão visual, i18n centralizado, CI gates (M7.4), useToast flaky.
