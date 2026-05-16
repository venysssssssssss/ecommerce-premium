# 02 — Backlog

Pontos: Fibonacci (1, 2, 3, 5, 8). Prioridade: P0 (bloqueia), P1 (core), P2 (polimento).

## Épico A — Dashboard & Visão Geral (P0)

| ID | História | Pts |
|----|---------|-----|
| A1 | Como admin, vejo KPIs (faturamento, pedidos, ticket médio, produtos, promoções, estoque baixo) | 2 |
| A2 | Filtro de período (7d/30d/90d/custom) recarrega KPIs e gráfico | 3 |
| A3 | Card de alertas (estoque crítico, pedidos pendentes >24h, reviews pendentes) | 3 |
| A4 | Tabela "Últimos pedidos" com link para detalhe | 1 |
| A5 | Gráfico de receita por dia (Recharts) responsivo + acessível | 2 |

## Épico B — Produtos (P0)

| ID | História | Pts |
|----|---------|-----|
| B1 | Listagem com paginação, busca, filtros (status, categoria, marca, faixa de preço) | 5 |
| B2 | Criar produto: form validado (Zod), slug auto, SEO meta, status default published | 3 |
| B3 | Editar produto: aba Detalhes, Mídia, Variantes, SEO, Inventário, Preços | 8 |
| B4 | Upload de imagens (drag-drop), reorder, alt-text, capa | 5 |
| B5 | Bulk: arquivar, excluir, alterar categoria/marca, exportar CSV, importar CSV | 5 |
| B6 | Duplicar produto | 1 |
| B7 | Histórico de alterações (deriva de audit log) | 2 |

## Épico C — Categorias (P0)

| ID | História | Pts |
|----|---------|-----|
| C1 | Visão árvore (drag-drop reorder, expand/collapse) | 5 |
| C2 | CRUD com slug auto, parent, ícone, ativar/desativar | 3 |
| C3 | Bloqueio de exclusão quando há produtos vinculados (mensagem clara) | 2 |

## Épico D — Marcas (P1)

| ID | História | Pts |
|----|---------|-----|
| D1 | CRUD com slug auto, descrição, status | 2 |
| D2 | Upload de logo + preview | 2 |
| D3 | Contador de produtos por marca | 1 |

## Épico E — Estoque (P0)

| ID | História | Pts |
|----|---------|-----|
| E1 | Lista por SKU com filtro (todos / baixo / esgotado) | 3 |
| E2 | Ajuste manual com motivo (entrada/saída/correção) → audit | 3 |
| E3 | Histórico de movimentações por SKU | 3 |
| E4 | Alertas de estoque baixo configuráveis (threshold por produto) | 3 |

## Épico F — Pedidos (P0)

| ID | História | Pts |
|----|---------|-----|
| F1 | Lista com filtros (status, data, cliente, valor) + busca | 3 |
| F2 | Detalhe: itens, totais, pagamento, envio, endereço, cliente | 5 |
| F3 | Mudar status com timeline + nota | 3 |
| F4 | Reembolso parcial/total stub (registra audit; gateway plug futuro) | 3 |
| F5 | Exportar pedidos CSV/XLSX | 2 |
| F6 | Reenviar e-mail de confirmação | 1 |

## Épico G — Promoções & Cupons (P1)

| ID | História | Pts |
|----|---------|-----|
| G1 | CRUD promoções: tipo (% / R$ / frete grátis), regras, janela | 3 |
| G2 | CRUD cupons: código único, limite uso, valor, vínculo a promoção | 3 |
| G3 | Preview de aplicação em carrinho de exemplo | 3 |

## Épico H — Clientes (P1)

| ID | História | Pts |
|----|---------|-----|
| H1 | Endpoint novo `/admin/customers` (lista, busca, detalhe) | 3 |
| H2 | Detalhe: dados, endereços, pedidos, ticket médio, LGPD | 3 |
| H3 | Exportar / anonimizar (LGPD) | 2 |

## Épico I — Reviews (P1)

| ID | História | Pts |
|----|---------|-----|
| I1 | Lista com filtros (pendente, aprovada, rejeitada) | 2 |
| I2 | Moderação: aprovar/rejeitar/responder | 2 |

## Épico J — Configurações (P0)

| ID | História | Pts |
|----|---------|-----|
| J1 | Loja: nome, logo, domínio, moeda, fuso, contato | 3 |
| J2 | Pagamento: chaves Pix, gateway cartão (stub) | 2 |
| J3 | Frete: zonas, faixas de CEP, prazos | 3 |
| J4 | E-mail: SMTP, templates transacionais | 2 |
| J5 | Integrações: Meta Pixel, GA4 (chave + ativar) | 1 |

## Épico K — Auditoria & LGPD (P1)

| ID | História | Pts |
|----|---------|-----|
| K1 | Filtros: usuário, entidade, ação, data | 3 |
| K2 | Detalhe de evento com diff (before/after) | 2 |
| K3 | LGPD: export e exclusão sob demanda | 3 |

## Épico L — Usuários & RBAC (P0)

| ID | História | Pts |
|----|---------|-----|
| L1 | Lista membros da loja + role | 2 |
| L2 | Convidar membro por e-mail, definir role | 3 |
| L3 | Editar role, remover membro | 2 |
| L4 | UI esconde ações sem permissão | 3 |

## Épico M — Multi-tenant (P0)

| ID | História | Pts |
|----|---------|-----|
| M1 | Store switcher no header | 3 |
| M2 | Sessão lembra última loja por usuário | 1 |

## Épico N — Polimento (P2)

| ID | História | Pts |
|----|---------|-----|
| N1 | Skeletons consistentes em todas as listas | 2 |
| N2 | Empty states com CTA | 2 |
| N3 | Toasts unificados (sucesso/erro/info) | 1 |
| N4 | a11y: aria-labels, foco visível, contraste AA | 3 |
| N5 | Atalhos de teclado (`g p` produtos, etc.) | 2 |

**Total: ~135 pontos.**
