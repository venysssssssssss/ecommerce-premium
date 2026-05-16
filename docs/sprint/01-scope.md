# 01 — Escopo

## Telas do Admin (apps/admin/src/app)

| Rota | Arquivo | Endpoints API | Status atual |
|------|---------|---------------|--------------|
| `/` (Dashboard) | `page.tsx` | `GET /admin/dashboard` | KPIs + gráficos OK; faltam alertas + filtros de período |
| `/login` | `login/page.tsx` | `POST /auth/login` | OK; falta "esqueci a senha" + lockout UI |
| `/produtos` | `produtos/page.tsx` | `GET/PATCH/DELETE /admin/products` | List+bulk OK; faltam filtros avançados, exportar CSV |
| `/produtos/novo` | `produtos/novo/page.tsx` | `POST /admin/products` | Default published OK; falta validação rica + upload imagens |
| `/produtos/[id]` | `produtos/[id]/page.tsx` | `GET/PATCH /admin/products/:id` | Edição parcial; faltam variantes, SEO, mídia |
| `/categorias` | `categorias/page.tsx` | CRUD `/admin/categories` + `/tree` | Lista+tree OK; falta drag-drop reorder, ativar/desativar |
| `/marcas` | `marcas/page.tsx` | CRUD `/admin/brands` | OK; falta logo upload + slug auto |
| `/estoque` | `estoque/page.tsx` | `GET /admin/inventory`, `POST /adjustments` | Lista+ajuste; faltam movimentos histórico, alertas |
| `/pedidos` | `pedidos/page.tsx` | `GET /admin/orders`, `PATCH /:id/status` | Lista+status; faltam timeline, refund, nota fiscal stub |
| `/promocoes` | `promocoes/page.tsx` | CRUD `/admin/promotions` | OK; faltam regras compostas + preview |
| `/clientes` | `clientes/page.tsx` | Deriva de `/admin/orders` | Stub; falta endpoint dedicado `/admin/customers` |
| `/configuracoes` | `configuracoes/page.tsx` | `GET/PATCH /admin/settings` | OK; falta seção pagamento + frete + e-mail |
| `/auditoria` | `auditoria/page.tsx` | `GET /admin/audit` | Lista; falta filtro por entidade/usuário/data |

## Endpoints API (apps/api/src/api/v1/admin)

`dashboard, products, categories, brands, orders, promotions, inventory, media, audit, lgpd, users, settings, reviews, stores, usage, coupons, bulk`

## Lacunas Críticas Identificadas

1. **Clientes**: sem endpoint próprio (`/admin/customers`); página deriva de orders.
2. **Mídia**: endpoint existe (`media.py` 12KB), mas sem widget de upload integrado em produtos/marcas.
3. **Cupons**: endpoint isolado, sem UI.
4. **Reviews moderação**: endpoint existe, sem tela.
5. **Bulk import/export produtos**: endpoint existe, sem UI.
6. **Lojas (multi-tenant switcher)**: `stores.py` existe, falta UI switcher no header.
7. **Usuários/RBAC**: endpoint existe, sem tela de gestão de membros.
8. **Permissões UI**: botões/ações não escondem por permissão do JWT.
9. **i18n parcial**: PT-BR fixo; aceitar.
10. **Acessibilidade**: faltam aria-labels e foco visível em alguns botões.
