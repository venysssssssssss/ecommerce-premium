# Product Map — FastShopping (verdade verificada no código, organizada pela jornada)

Classificação: **IMPLEMENTED** (existe e testado) · **CONFIG** (existe, depende de configuração do lojista) · **N/A** (não fabricar no marketing).

## ACQUIRE — como o cliente chega
| Capacidade | Status | Evidência |
|---|---|---|
| Loja no ar por onboarding 5 passos (dados → template → tema → produtos → publicar) | IMPLEMENTED | `apps/admin/src/app/onboarding/page.tsx:19-23`, e2e `07-onboarding.spec.ts` |
| Editor de tema com preview live da vitrine (wordmark, paleta, dark/light) | IMPLEMENTED | `apps/admin/src/app/configuracoes/aparencia/page.tsx:147-332` |
| Templates com identidade própria: Hangar (dark tech), Obra (construção), Bossa (beleza), Editorial | IMPLEMENTED | `packages/ui/src/themes/presets.ts:69-173` (mudam cores, fontes, radius, texturas, sombras) |
| SEO: JSON-LD, sitemap, robots + PWA offline | IMPLEMENTED | `apps/storefront/src/app/layout.tsx:158-192` |
| WhatsApp da loja no site e no WhatsApp (deeps wa.me, consentimento) | IMPLEMENTED | `apps/storefront/src/lib/whatsapp.ts:28-46`, consent `apps/api/src/domain/customers/consent.py` |

## SELL — como a venda acontece
| Capacidade | Status | Evidência |
|---|---|---|
| Vitrine completa: home, PLP com filtros/ordenação, PDP com prova (bateria, garantia), favoritos | IMPLEMENTED | `apps/storefront/src/app/produtos/*`, `favoritos/` |
| Carrinho + carrinho compartilhável (token 7d → wa.me → checkout) | IMPLEMENTED | `apps/api/src/api/v1/public/shared_carts.py:115-156` |
| Checkout 3 blocos: dados (CPF/CNPJ validado), entrega (CEP/retirada), pagamento | IMPLEMENTED | `apps/storefront/src/app/checkout/[cartId]/page.tsx:911-956` |
| **Venda assistida**: admin seleciona variantes → reserva estoque (30min) → pedido `AS` → Pix + link de pagamento → mensagem pronta para WhatsApp | IMPLEMENTED (Pix-only V1) | `apps/api/src/api/v1/admin/assisted_sales.py` (wa.me deep-link, não API) |
| Pagamentos Pix (QR + copia-e-cola + expiração), cartão até 12×, boleto, pagar na retirada | CONFIG | `apps/api/src/infrastructure/payments/{factory,mercado_pago,stripe_checkout}.py`; simulação default fora de produção |
| Reviews / avaliação pós-venda | IMPLEMENTED | `apps/admin/src/app/reviews/page.tsx`, `apps/api` reviews |

## PAY — como o dinheiro chega
| Capacidade | Status | Evidência |
|---|---|---|
| Stripe (cartão, hosted) e Mercado Pago (Pix + boleto) por loja | CONFIG | `factory.py:36-64` — chaves do lojista; `simulation_mode` |
| Pix pendente/recuperável: template `pix_pending`, evento de expiração | IMPLEMENTED | `apps/api/src/api/v1/admin/message_templates.py` |
| Cupons + promoções + campanhas flash Pix (desconto no checkout) | IMPLEMENTED | `apps/api/src/domain/promotions/engine.py`, `api/v1/admin/campaigns.py` |
| Billing próprio FastShopping: Stripe assinatura, dunning 7 dias, planos | IMPLEMENTED | `apps/api/src/domain/{billing,plans}.py`, `core/entitlements.py` |

## OPERATE — como a operação roda
| Capacidade | Status | Evidência |
|---|---|---|
| Pedidos: kanban por status, bulk, detail modal, reembolso, impressão | IMPLEMENTED | `apps/admin/src/components/orders/*`, `pedidos/page.tsx:416-443` |
| Estoque: saldo, movimentos (ajuste/reserva/libera/dedução/repor/devolve), reservas TTL 30min, alerta de baixo | IMPLEMENTED | `apps/api/src/domain/inventory/models.py`, `estoque/page.tsx:70-122` |
| Catálogo: produtos, variantes, import CSV, categorias, marcas | IMPLEMENTED | `apps/admin/src/app/{produtos,categorias,marcas}` |
| Cron worker: limpeza de carrinhos, liberação de reservas, reindex, dunning | IMPLEMENTED | `apps/worker/src/worker.py` |

## RELATE — o que continua depois do clique
| Capacidade | Status | Evidência |
|---|---|---|
| Templates de mensagem da loja (verbatim): `product_recommendation`, `abandoned_cart`, `pix_pending`, `order_paid`, `ready_for_pickup`, `flash_promo`, `post_sale_review` | IMPLEMENTED | `apps/api/src/api/v1/admin/message_templates.py` (admin edita; HTML email com marca) |
| Notificações transacionais: order created/paid/shipped/canceled, welcome — email real SMTP; WhatsApp/SMS = registro fake | IMPLEMENTED (email real; WhatsApp fake-channel) | `apps/api/src/domain/notifications/{templates,channels}.py:156-217` |
| Recuperação de carrinhos abandonados: página admin com opt-in, mensagem pronta, botão Enviar WhatsApp | IMPLEMENTED | `apps/admin/src/app/carrinhos/abandonados/page.tsx:195-246` |
| Segmentos: new, recurring, vip, inactive 30/60/90, opt-in WhatsApp, abandoned cart | IMPLEMENTED | `apps/api/src/api/v1/admin/customers.py` segments |
| Onboarding/validação: e-mail verificação, magic link, aceite de convite | IMPLEMENTED | `apps/admin/src/app/auth/*` |

## UNDERSTAND — os dados viram contexto
| Capacidade | Status | Evidência |
|---|---|---|
| Dashboard: 6 KPIs com tendência, receita com overlay período anterior, heat por hora, top produtos | IMPLEMENTED | `apps/admin/src/app/page.tsx:258-486`, `MetricCards.tsx:45-100` |
| Funil por status do pedido (pending_payment → delivered) com conversão | IMPLEMENTED | `FunnelChart.tsx:39-60` |
| Curva ABC + insight "Curva ABC: proteger campeão" | IMPLEMENTED | `apps/api/src/api/v1/admin/dashboard.py:404-407` |
| Cohort | N/A no UI (flag de plano existe; sem tela) | não fabricar |
| Heat por horário e conversion widget: variação sintética demo | PARTIAL | não usar como prova de fatos operacionais |

## ACT — o sistema sugere o próximo passo
| Capacidade | Status | Evidência |
|---|---|---|
| "O que fazer hoje": 6 regras reais com dismiss persistido (n/7 ações) | IMPLEMENTED | `apps/api/src/api/v1/admin/growth.py:259-310`, `GrowthActions.tsx:60-79` |
| Mensagens verbatim: "N produto(s) com estoque parado — criar promoção Pix" / "N carrinho(s) abandonado(s) — chamar no WhatsApp" / "1 pedido pago aguardando envio" / "Curva ABC: proteger campeão" | IMPLEMENTED | `growth.py:154-183`, `dashboard.py:404-407` |

## SCALE — sem remendo
| Capacidade | Status | Evidência |
|---|---|---|
| Multi-loja (limite por plano) + multi-marca | IMPLEMENTED | `db/models.py:127,331`, `admin/stores.py` |
| Usuários + 7 papéis + 13 permissões + overrides por tenant | IMPLEMENTED | `core/security.py`, `admin/roles.py`, e2e `test_rbac_effective.py` |
| Auditoria completa | IMPLEMENTED | `db/models.py:1251`, `admin/audit.py` |
| Webhooks outbound assinados + retry, inbound Stripe/pagamento | IMPLEMENTED | `infrastructure/webhooks.py`, `admin/integrations.py` |
| API keys + integrações (Mercado Pago token, card gateway) | IMPLEMENTED | `admin/integrations.py:262-304` |
| WhatsApp / SMS / Telegram como canais | FAKE (log no console) | não prometer entrega WhatsApp automática |

## Planos (fonte: `apps/api/src/domain/plans.py`)
| Plano | Mensal | Anual | Produtos | Lojas | Usuários | Pedidos/mês | Taxa | Extras |
|---|---|---|---|---|---|---|---|---|
| Starter | R$ 89 | R$ 890/ano | 300 | 1 | 3 | 500 | 2% | funil; WhatsApp + cupons |
| Growth | R$ 249 | R$ 2.490/ano | 3.000 | 3 | 10 | 5.000 | 1% | cohort flag, ABC, multi-marca |
| Scale | R$ 599 | R$ 5.990/ano | ∞ | 10 | ∞ | ∞ | 0,5% | export, API |

- Trial = **20 dias** no plano **Growth** (`TRIAL_DAYS=20`, `ensure_trial_subscription` → growth, limits 50 produtos/50 pedidos).
- Growth exigido por `data_cohort`/`abc_curve` (flags); Funil+ABC vivos no dashboard.

## NÃO fabricar (anti-claims)
- Sem WhatsApp Business API (apenas deep-links wa.me + templates prontos + consent).
- Sem cohort UI; sem canal Telegram ativo; sem prova social/testimonials.
- Sem números de conversão reais de clientes; conversão do funil é status-based.
