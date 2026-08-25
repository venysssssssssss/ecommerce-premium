# Sprint 09 — Hardening Multi-Tenant P0 + Exploração dos Templates

**Data:** 2026-07-04
**Origem:** Review externo (14 pontos fracos críticos). Todos os achados P0 foram
verificados no código antes deste plano.
**Direção do produto (decisão do fundador):** manter multi-tenant, manter os 3
templates padrão (`hangar`, `obra`, `bossa`) e explorá-los mais a fundo — não
nichar removendo features nesta sprint.

---

## Achados verificados (evidência no código)

| # | Achado | Evidência | Severidade |
|---|--------|-----------|------------|
| 1 | `is_admin` é bypass global de tenant | `dependencies/tenant.py::require_store_access` retorna store sem checar membership quando `current_user.is_admin`; idem `require_permission`, `require_tenant_owner`, `get_effective_role` | **P0** |
| 2 | Todo signup self-service vira admin global | `api/v1/auth.py::register_admin` cria `User(role="owner", is_admin=True)` | **P0** |
| 3 | Unicidade global onde deveria ser por loja | `models.py`: `Brand.slug`, `Category.slug`, `Product.slug` `unique=True`; `ProductVariant.sku` `unique=True`; `StockLocation.code` `unique=True`; `Product.store_id` nullable e **sem FK** | **P0** |
| 4 | App checa slug por loja, banco impede global | `admin/products.py::create_product` checa slug com `store_id`, mas constraint é global — IntegrityError 500 na 2ª loja | **P0** |
| 5 | FKs de request não validadas contra a store | `create_product` atribui `brand_id`/`category_id` só com `_parse_uuid` | **P1** |
| 6 | Audit logs sem autor | 9+ pontos com `user_id=None` em `products.py`, `categories.py`, `orders.py`, `customers.py` | **P1** |
| 7 | Env drift produção | `Settings` sem `env_prefix`; `.env.production.example` usa `API_CORS_ORIGINS`/`API_DEBUG` que **não mapeiam** para `cors_origins`/`debug` (`extra="ignore"` = silêncio); compose passa `CORS_ORIGINS` | **P1** |
| 8 | Redis sem senha no template prod | `.env.production.example` `REDIS_URL=redis://redis:6379/0` sem auth | **P1** |
| 9 | Tokens no localStorage (admin) | `apps/admin/src/lib/auth.tsx` | **P2** (planejar cookie httpOnly) |
| 10 | Checkout chama gateway dentro da transação | fluxo checkout | **P2** (redesign async) |
| 11 | Compose expõe todas as portas | `docker-compose.yml` | **P2** (compose.prod) |

---

## Épico A — Autorização multi-tenant (P0)

**Objetivo:** lojista owner NUNCA acessa dados de outra loja; admin de plataforma
é papel separado e explícito.

- [x] A1. Migração: renomear semanticamente — adicionar `users.is_platform_admin`
      (bool, default false), migrar dados: só o admin interno seed
      (`admin@fastshopping.com.br`) mantém `true`; todos os demais `false`.
      Manter coluna `is_admin` até A6 (compat), mas parar de escrever nela.
- [x] A2. `register_admin`: criar usuário com `is_admin=False` (lojista =
      `TenantMember(role="owner")` apenas).
- [x] A3. `require_store_access` / `require_permission` / `require_tenant_owner` /
      `get_effective_role`: bypass só com `is_platform_admin`.
- [x] A4. Seed: usuário admin interno com `is_platform_admin=True`.
- [x] A5. Testes cross-tenant obrigatórios (novo `test_cross_tenant.py`):
      - owner A não lista produtos da loja B (403);
      - owner A com `X-Store-Slug` de B → 403;
      - owner A não lê pedidos de B;
      - viewer não faz mutation;
      - signup novo NÃO vira platform admin;
      - platform admin acessa qualquer loja.
- [ ] A6. (Sprint futura) dropar coluna `is_admin` após período de compat.

## Épico B — Schema store-scoped (P0)

**Objetivo:** banco garante o que a aplicação promete.

- [x] B1. Migração 022:
      - `products.store_id` NOT NULL + FK `stores.id` (backfill: única store existente);
      - drop unique global de `products.slug`, `brands.slug`, `categories.slug`;
      - criar `unique(store_id, slug)` nas três;
      - `product_variants`: drop unique global `sku`, criar `unique(product_id via store)` →
        denormalizar `store_id` em `product_variants` + `unique(store_id, sku)`;
      - `stock_locations.code`: `unique(store_id, code)`.
- [x] B2. Models atualizados para espelhar as constraints.
- [x] B3. `create_product`/`update_product`: validar `brand_id`/`category_id`
      pertencem à mesma store (404 se não).
- [x] B4. Teste adicionado: duas lojas criam mesmo slug/SKU sem conflito; validação de FK cross-store implementada em `create_product`/`update_product` (rodar integração com Postgres).

## Épico C — Config/produção coerente (P1)

- [x] C1. `.env.production.example`: renomear `API_CORS_ORIGINS`→`CORS_ORIGINS`,
      `API_DEBUG`→`DEBUG`, remover `API_PORT`/`API_HOST` mortos; adicionar
      `REDIS_PASSWORD` e URLs autenticadas (`redis://:pass@redis:6379/0`);
      adicionar `DATABASE_URL`.
- [x] C2. Teste unit: carregar `.env.production.example` com placeholders fake e
      validar que `Settings` recebe os valores (mata drift futuro).
- [x] C3. Audit logs com autor: passar `current_user.id` nos call sites existentes (`products`, `categories`, `orders`, `customers`). Sem helper novo: diff menor.

## Épico D — Exploração dos 3 templates (produto)

**Objetivo:** `hangar`, `obra`, `bossa` deixam de ser só tokens/fontes e viram
experiências distintas de vitrine.

- [ ] D1. Auditar o que cada template muda hoje (tokens, fonts, voice) e
      documentar em `docs/design/templates.md`.
- [ ] D2. Por template, definir e implementar diferenciação estrutural na home:
      - `hangar` (dark/comercial): hero denso, grid compacto, badges de urgência/estoque;
      - `obra` (industrial/claro): tipografia display gigante, seções em blocos, CTA bruto;
      - `bossa` (editorial): hero com narrativa, cards espaçados, curadoria/coleções.
      Implementação via `data-template` no layout + CSS por template (sem fork de componentes).
- [ ] D3. Merch modules por template: `proof_module` (battery/warranty/reviews)
      renderizado de forma distinta em cada template no PDP.
- [ ] D4. Onboarding: preview real dos 3 templates com produtos demo (não só swatch).

## Fora desta sprint (registrado, não esquecido)

- Refresh token → cookie httpOnly (P2, épico próprio — toca admin+API+CORS).
- Checkout async via outbox/worker (P2, épico próprio).
- `docker-compose.prod.yml` com portas fechadas (P2).
- Rate limit fail-closed em prod (P2).
- CI: gates E2E Playwright + testes de migração (entra junto do épico de CI).
- Marketplace hub (Mercado Livre/Shopee) — tese P2 do roadmap.

## Status de execução — 2026-07-04

Concluído nesta execução:

- `is_platform_admin` separado de `is_admin`; bypass cross-tenant só para platform admin.
- Signup/invite/user admin não grava mais `is_admin=True` para lojista/tenant admin.
- Migração `022_store_scoped_catalog`: adiciona platform flag, backfill, remove uniques globais e cria uniques por store.
- `ProductVariant.store_id` obrigatório em API, seed e fixtures.
- Validação de `brand_id`/`category_id` contra store no create/update de produto.
- `.env.production.example` alinhado com `Settings` e Redis autenticado.
- Audit logs admin existentes recebem `current_user.id`.
- Teste unitário sem Postgres prova que `is_admin` legado não bypassa tenant e platform admin bypassa.

Validação rodada:

- `python3 -m compileall ...` nos arquivos Python tocados: OK.
- `apps/api/.venv/bin/ruff check ...`: OK.
- `apps/api/.venv/bin/pytest apps/api/src/tests/unit/test_production_checks.py apps/api/src/tests/unit/test_tenant_access_dependency.py -q`: `17 passed`.
- `npm run typecheck --workspace @fastshopping/admin`: OK.
- `alembic heads`: `022_store_scoped_catalog (head)`.

Validação online — 2026-07-04 (2ª execução):

- Postgres subiu via compose; suíte completa: `237 passed, 2 skipped`.
- `alembic upgrade head` em banco limpo: 001→022 OK.
- Fix na migração 022: revision id encurtado (limite 32 chars de `alembic_version`) e
  drop dos UNIQUE INDEXES `ix_*` (unique global materializado como índice, não constraint);
  recriados como índices simples. Verificado no banco: só uniques `uq_*_store_*` + pkeys.
- Fixes de teste: flush antes de `TenantMember` (FK), user persistido em
  `test_admin_product_public_visibility` e `test_order_rma` (audit FK / novo param `current_user`).

Pendente:

- Épico D de templates (produto, não segurança) — ver seção Épico D.
- A6: dropar coluna `is_admin` em sprint futura.

## Definition of Done

- `pytest` verde incluindo novos testes cross-tenant e schema, com Postgres local/CI ativo.
- Migração 022 aplica em banco com dados existentes.
- Duas lojas demo com mesmo slug de produto/SKU coexistem.
- Signup novo não acessa loja alheia.
- Templates visualmente distintos além de cor/fonte (screenshot nos 3) — Épico D.
