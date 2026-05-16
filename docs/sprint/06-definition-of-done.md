# 06 — Definition of Done

Uma história só é DONE quando TODOS os itens abaixo estão verdes:

## Código

- [ ] Diff mínimo, segue SOLID, sem `any` injustificado.
- [ ] Lint: `ruff check` e `eslint` PASS.
- [ ] Tipos: `mypy --strict` (módulos novos) e `tsc --noEmit` PASS.
- [ ] Sem `console.log` / `print` deixados.
- [ ] Migrações Alembic geradas e revisadas; `downgrade` testado.

## Testes

- [ ] Unit + integração novos cobrem caminho feliz + ≥2 negativos.
- [ ] Cobertura local não regride (>1 pp).
- [ ] E2E relevante atualizado/passa.

## Segurança

- [ ] RBAC: endpoint exige `require_permission(...)`.
- [ ] Tenancy: queries filtradas por `store_id`.
- [ ] Audit log emitido para ações de escrita.
- [ ] Sem segredos no diff.

## UX / Frontend

- [ ] Estado de loading (skeleton), erro (ErrorState com retry), vazio (com CTA).
- [ ] Toasts unificados.
- [ ] a11y: aria-labels, foco visível, contraste AA.
- [ ] Mobile breakpoints OK (≥ 360 px).

## Docs

- [ ] Endpoint documentado em `/docs` (OpenAPI summary/description).
- [ ] `CONTEXT.md` atualizado se decisão chave.
- [ ] Entrada em `CHANGELOG.md`.

## Review

- [ ] PR pequeno (≤ 500 linhas diff preferencial).
- [ ] Demo (gif/loom) anexada.
- [ ] Aprovação de 1 revisor + CI verde.
