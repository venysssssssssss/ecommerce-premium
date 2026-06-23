# Contributing

## Fluxo recomendado

1. Atualize sua branch.
2. Leia docs relevantes em [../README.md](../README.md).
3. Faça mudança mínima e reversível.
4. Atualize docs se contrato mudar.
5. Rode validação do caminho alterado.
6. Faça commit pequeno com mensagem clara.

## Commits

Use Conventional Commits quando possível:

- `feat: ...`
- `fix: ...`
- `docs: ...`
- `test: ...`
- `ci: ...`
- `refactor: ...`
- `chore: ...`

## Contratos que não devem ser quebrados sem discussão

- Prefixo API `/api/v1`.
- Schema PostgreSQL `fastshopping`.
- Seed local com admin `admin@fastshopping.com.br`.
- Root npm lockfile `package-lock.json`.
- Produção com docs públicas desabilitadas.
- Multi-tenancy por store/tenant/membership.

## Quando atualizar docs

| Mudança | Doc obrigatório |
|---|---|
| Endpoint/schema API | [../api/overview.md](../api/overview.md) + `make docs-generate` |
| Migration/model/seed | [../database/schema.md](../database/schema.md) |
| Docker/env/setup | [getting-started.md](getting-started.md) |
| Test/CI/lint | [testing.md](testing.md) e [../qa/strategy.md](../qa/strategy.md) |
| Fluxo cross-service | [../architecture/overview.md](../architecture/overview.md) |

## Checklist antes de abrir PR

```bash
make docs-check
apps/api/.venv/bin/python -m pytest apps/api/src/tests/unit/ -q --tb=short
npm run typecheck --workspace @fastshopping/admin
npm test --workspace @fastshopping/admin
npm run typecheck --workspace @fastshopping/storefront
npm test --workspace @fastshopping/storefront
```

Se algum comando não puder rodar, explique motivo e risco no PR.

## Segurança

- Não commite secrets.
- Não cole tokens reais em docs/testes.
- Não rode reset/seed contra banco compartilhado sem permissão explícita.
- Webhooks e pagamentos reais exigem secrets reais só em ambiente seguro.
