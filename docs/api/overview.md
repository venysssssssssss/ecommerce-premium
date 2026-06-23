# API Guide

API principal fica em `apps/api` e expõe FastAPI em `/api/v1`.

## OpenAPI

Em ambiente dev/test:

- Swagger UI: `http://localhost:8000/docs`
- ReDoc: `http://localhost:8000/redoc`
- JSON: `http://localhost:8000/openapi.json`
- Snapshot versionado: [openapi.json](openapi.json)

Gerar snapshot:

```bash
make docs-generate
```

Validar docs/API:

```bash
make docs-check
```

Em produção (`ENVIRONMENT=production`), `/docs`, `/redoc` e `/openapi.json` ficam desabilitados por segurança.

## Convenções HTTP

- Prefixo versionado: `/api/v1`.
- JSON por padrão.
- Mutations exigem header anti-CSRF em app/browser: `X-Requested-With: XMLHttpRequest` ou `X-CSRF-Token`.
- Webhooks em `/api/v1/webhooks/*` não passam pelo mesmo gate CSRF.
- Multi-tenant storefront usa `X-Store-Slug`.
- Admin usa JWT + membership/role do tenant.

## Grupos de rota

Fonte real: `apps/api/src/api/v1/router.py`.

| Grupo | Prefixo | Responsabilidade |
|---|---|---|
| Auth | `/api/v1/auth` | login, refresh, cadastro admin, magic link, OAuth, verificação de email |
| Public catalog | `/api/v1/public` | catálogo público, busca, storefront settings, shared carts |
| Cart | `/api/v1/cart` | carrinho de visitante/cliente |
| Checkout | `/api/v1/checkout` | checkout, criação de pedido, pagamento |
| Customer | `/api/v1/customer` | pedidos, perfil, reviews de cliente |
| Admin | `/api/v1/admin` | SaaS admin: catálogo, pedidos, estoque, usuários, settings, billing |
| Webhooks | `/api/v1/webhooks` | provedores de pagamento e integrações externas |

## Auth e RBAC

- JWT HS256 usa `API_SECRET_KEY`.
- Access token padrão expira em 30 minutos.
- Refresh token padrão expira em 7 dias.
- Roles principais: `owner`, `admin`, `manager`, `editor`, `support`, `viewer`, `customer`.
- Permissões efetivas combinam defaults estáticos e overrides em `role_permissions`.

Código relevante:

- `apps/api/src/core/security.py`
- `apps/api/src/api/v1/dependencies/auth.py`
- `apps/api/src/api/v1/admin/roles.py`

## Tenancy

```mermaid
sequenceDiagram
    participant Storefront
    participant API
    participant TenantResolver
    participant DB as PostgreSQL fastshopping

    Storefront->>API: GET /api/v1/public/products<br/>X-Store-Slug: demo-bossa-presentes
    API->>TenantResolver: resolve slug
    TenantResolver->>DB: select stores where slug = header
    DB-->>TenantResolver: store + tenant
    TenantResolver-->>API: request-scoped store
    API->>DB: query products where store_id = store.id
    API-->>Storefront: public catalog JSON
```

Admin não confia em `X-Store-Slug` sozinho. Admin resolve tenant/store a partir do token, membership e rotas/admin state.

## Erros

API usa respostas JSON com `error`, `message` e `details` para falhas padronizadas. Mensagens de usuário ficam em PT-BR quando aplicável.

Exemplo:

```json
{
  "error": "rate_limited",
  "message": "Muitas requisições. Aguarde alguns instantes e tente novamente.",
  "details": {"retry_after": 60}
}
```

## Payments/webhooks

Providers atuais:

- `fake`
- `mercado_pago`
- `stripe`

Arquivos:

- `apps/api/src/infrastructure/payments/factory.py`
- `apps/api/src/infrastructure/payments/fake.py`
- `apps/api/src/infrastructure/payments/mercado_pago.py`
- `apps/api/src/infrastructure/payments/stripe_checkout.py`
- `apps/api/src/api/v1/webhooks/payment.py`
- `apps/api/src/api/v1/webhooks/stripe.py`

## Checklist para mudar API

1. Alterar endpoint/schema.
2. Adicionar/atualizar testes unitários ou integração segura.
3. Rodar teste do caminho alterado.
4. Rodar `make docs-generate`.
5. Atualizar este guia se contrato público mudou.
6. Rodar `make docs-check`.
