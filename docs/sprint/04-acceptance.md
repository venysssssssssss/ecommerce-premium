# 04 — Critérios de Aceite

Cada história só fecha se TODOS os itens da seção passarem.

## Dashboard

- KPIs carregam < 1s em 1k pedidos seed; refetch a cada 30s sem flicker.
- Filtro de período altera `revenue_by_day`, `kpis`, `recent_orders`.
- Alertas mostram contagem real (estoque<min, pedidos pendentes >24h, reviews pending).
- Tabela "últimos pedidos" linka para `/pedidos/[id]`.
- Erro de API renderiza `ErrorState` com retry.

## Produtos

- Lista paginada (20/pg), busca por nome/SKU, filtros combinados, URL reflete estado (`?q=&status=&cat=`).
- Criar: validação Zod inline; slug auto a partir do nome; default `status=published`; redireciona para detalhe.
- Editor abas: Detalhes, Mídia, Variantes, Preços, Inventário, SEO; dirty-state com confirm ao sair.
- Upload: drag-drop, progress, capa marcada, alt-text obrigatório, reorder por drag.
- Bulk: arquivar/excluir/categoria/marca via seleção; export CSV; import CSV com dry-run + relatório.
- Duplicar: cria com `[CÓPIA]` no nome, status draft.
- Histórico: lista alterações com diff.

## Categorias

- Árvore expansível, drag-drop persiste `position` e `parent_id`.
- Criar/editar com slug auto, parent dropdown, toggle ativo.
- Excluir categoria com produtos: HTTP 409 traduzido em modal claro.

## Marcas

- CRUD com slug auto.
- Logo upload (mesmo widget de produtos).
- Coluna "produtos" mostra count agregado.

## Estoque

- Lista por SKU, filtro (baixo<min, esgotado=0, todos).
- Ajuste manual: motivo obrigatório (enum), cria registro em audit.
- Histórico por SKU em modal/painel lateral.
- Alerta de threshold por produto (`min_stock`).

## Pedidos

- Lista com filtros (status, range data, valor, busca cliente), paginada.
- Detalhe: header (id, data, status, total), itens, totais (sub/frete/desc/total), pagamento, envio, cliente, endereço.
- Status com timeline visual; nota opcional registrada em audit.
- Refund: modal com valor; registra audit; backend stub retorna ok (gateway plug futuro).
- Export CSV/XLSX respeitando filtros atuais.
- Reenviar e-mail: chama endpoint, toast sucesso.

## Promoções & Cupons

- Promoção: tipo, valor, janela (start/end UTC), regras (min carrinho, produtos/categorias incluídos/excluídos).
- Cupom: código único (unique constraint), limite global e por usuário, valor/percentual ou herda promoção.
- Preview: input de carrinho mock; mostra desconto aplicado.

## Clientes

- Endpoint `GET /admin/customers` (list, search, detail) implementado.
- Lista: nome, e-mail, telefone, pedidos, LTV, último pedido.
- Detalhe: dados, endereços, pedidos, métricas; ações LGPD (export json, anonimizar).

## Reviews

- Lista com filtro de status; ordenar por data.
- Moderação: aprovar/rejeitar (transição de status), resposta opcional (texto), audit log gravado.

## Configurações

- 5 abas: Loja, Pagamento, Frete, E-mail, Integrações.
- Cada `PATCH /admin/settings` valida JSON schema e persiste.
- Botão "Testar conexão" em SMTP e gateway (stub ok).

## Auditoria & LGPD

- Filtros: usuário, entidade, ação, range data; paginação.
- Detalhe expande payload `before`/`after` em diff.
- LGPD: pedidos de export + exclusão registram solicitação com status (pendente/concluído).

## Usuários & RBAC

- Lista membros com role.
- Convite por e-mail (token único, expira 7d).
- Edição de role/remoção exige permissão `members.manage`.
- Botões ocultos quando JWT não possui permissão.

## Multi-tenant

- Switcher mostra apenas lojas do usuário (JWT `stores[]`).
- Trocar loja atualiza header `X-Store-Slug` e invalida cache TanStack.
- Última loja persiste em `localStorage`.

## Polimento

- Skeletons em todas as listas (mesma altura do row real).
- Empty state com CTA por tela (ex.: "Nenhum produto. Criar primeiro?").
- Toasts unificados via `useToast` (sucesso/erro/info), sem `alert()`.
- Lighthouse a11y ≥ 90 nas telas principais; foco visível; aria-labels em ícones.
- Atalhos `g p` produtos, `g o` pedidos, `g d` dashboard, `/` foco busca.
