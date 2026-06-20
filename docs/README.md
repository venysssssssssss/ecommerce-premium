# Documentação — FAST SHOPPING / FastShopping

Docs são código: versionadas junto com implementação, revisadas em PR e validadas por `make docs-check`.

## Por onde começar

| Perfil | Leia primeiro | Depois |
|---|---|---|
| Novo dev | [development/getting-started.md](development/getting-started.md) | [development/testing.md](development/testing.md), [development/contributing.md](development/contributing.md) |
| API consumer | [api/overview.md](api/overview.md) | [api/openapi.json](api/openapi.json) |
| Backend/data engineer | [database/schema.md](database/schema.md) | [architecture/overview.md](architecture/overview.md) |
| QA engineer | [qa/strategy.md](qa/strategy.md) | [development/testing.md](development/testing.md) |
| Operação/deploy | [runbooks/production-deploy-checklist.md](runbooks/production-deploy-checklist.md) | [runbooks/scaling.md](runbooks/scaling.md) |

## Mapa

- [API](api/overview.md)
- [Arquitetura](architecture/overview.md)
- [Database](database/schema.md)
- [Development setup](development/getting-started.md)
- [Testing](development/testing.md)
- [Contributing](development/contributing.md)
- [QA strategy](qa/strategy.md)
- [ADRs](adr/ADR-001-headless-commerce.md)
- [Runbooks](runbooks/production-deploy-checklist.md)

## Regras docs-as-code

1. Mudou API? Rode `make docs-generate` e revise `docs/api/openapi.json`.
2. Mudou schema/migration/seed? Atualize [database/schema.md](database/schema.md).
3. Mudou fluxo local/env/CI? Atualize [development/getting-started.md](development/getting-started.md) ou [development/testing.md](development/testing.md).
4. Mudou arquitetura, fila, storage, proxy, deploy? Atualize [architecture/overview.md](architecture/overview.md).
5. Antes de commit/PR, rode:

```bash
make docs-check
```

## Validação automatizada

`make docs-check` faz:

- geração determinística de OpenAPI;
- existência dos docs obrigatórios;
- validação de links Markdown locais nos docs obrigatórios;
- validação de blocos fenced Markdown, incluindo Mermaid;
- validação básica de `docs/api/openapi.json`.
