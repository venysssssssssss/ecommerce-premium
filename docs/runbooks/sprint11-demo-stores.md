# Sprint 11 — Runbook de demo WhatsApp-first

Data: 2026-05-30

## Comando para preparar a demo

> O seed completo limpa e recria os dados de desenvolvimento. Não execute em banco com dados reais.

```bash
make migrate
make seed
```

O `make seed` executa `apps/api/src/scripts/seed.py` e cria, além da loja padrão FAST SHOPPING, três lojas de demonstração brasileiras:

| Vertical | Store slug | Template | WhatsApp |
|---|---|---|---|
| Celulares/assistência | `demo-celulares-assistencia` | Hangar | +55 (11) 98765-4321 |
| Materiais de construção/ferramentas | `demo-materiais-obra` | Obra | +55 (31) 99876-1200 |
| Moda/beleza/presente | `demo-bossa-presentes` | Bossa | +55 (71) 99123-4567 |

Cada demo nasce com categorias, produtos publicados, imagens primárias, estoque, campanha Pix Relâmpago ativa, 3 clientes com opt-in WhatsApp e 3 pedidos plausíveis.

## URLs úteis

Para abrir uma vertical no storefront, rode o storefront com o slug desejado:

```bash
NEXT_PUBLIC_STORE_SLUG=demo-celulares-assistencia npm run dev --workspace @fastshopping/storefront
NEXT_PUBLIC_STORE_SLUG=demo-materiais-obra npm run dev --workspace @fastshopping/storefront
NEXT_PUBLIC_STORE_SLUG=demo-bossa-presentes npm run dev --workspace @fastshopping/storefront
```

Admin local:

```text
URL: http://localhost:3001/admin
Email: admin@fastshopping.com.br
Senha: Admin@2026!
```

No admin, selecione/troque o `X-Store-Slug` via contexto/localStorage conforme o fluxo atual do painel.

## Roteiro comercial de 8 minutos

1. **0:00-0:45 — Promessa**: “loja vendendo em 15 minutos, bonita como marca grande e simples como WhatsApp”.
2. **0:45-1:30 — Onboarding/checklist**: mostrar loja publicada, WhatsApp e Pix configurados, produtos no ar.
3. **1:30-2:30 — Storefront premium**: alternar entre Hangar, Obra e Bossa para provar adaptação por vertical.
4. **2:30-3:30 — Produto e WhatsApp**: abrir PDP, mostrar badge Pix Relâmpago e CTA “Comprar pelo WhatsApp”.
5. **3:30-4:30 — Carrinho compartilhável**: adicionar item ao carrinho, gerar mensagem `wa.me` com link de recuperação/checkout.
6. **4:30-5:30 — Checkout Pix**: concluir pedido Pix, destacar QR/copia-cola, timer e status seguro.
7. **5:30-6:30 — Admin vendedor**: abrir venda assistida ou pedidos, copiar mensagem pronta de WhatsApp/Pix.
8. **6:30-7:30 — Command Center**: mostrar ações “o que fazer hoje”: carrinho abandonado, estoque parado, reviews e envio.
9. **7:30-8:00 — Fechamento**: reforçar dados próprios, marca própria, Pix/WhatsApp e campanhas em poucos cliques.

## Checklist “loja pronta”

- [ ] Store slug correto selecionado no admin e storefront.
- [ ] WhatsApp ativo em `settings.merch.whatsapp`.
- [ ] Pelo menos 4 produtos publicados com imagem e estoque.
- [ ] Campanha Pix Relâmpago ativa e visível no PDP/PLP.
- [ ] 3 clientes aparecem no CRM com opt-in WhatsApp.
- [ ] 3 pedidos aparecem no admin/relatórios.
- [ ] Carrinho abre CTA de compartilhamento WhatsApp.
- [ ] Checkout Pix cria pedido sem duplicidade.
- [ ] Command Center mostra ações ou estado vazio com próximo passo.
- [ ] Grafana `FAST SHOPPING Commerce - Funil de vendas` abre sem erro quando observability está de pé.

## Validações automatizadas relacionadas

```bash
cd apps/api
../../venv/bin/ruff check src/scripts/seed.py src/tests/unit/test_demo_seed_specs.py src/tests/integration/test_demo_seed_stores.py
../../venv/bin/python -m pytest src/tests/unit/test_demo_seed_specs.py src/tests/integration/test_demo_seed_stores.py -q
```

## Observações

- WhatsApp v1 usa link/template (`wa.me`), sem depender da Cloud API.
- Imagens das demos usam caminhos estáveis `/demo/...`; se a CDN/estáticos não tiverem esses arquivos, o storefront deve cair no fallback visual já existente.
- O seed completo é destrutivo por design para ambiente local/demo; para produção use migrações e carga controlada.
