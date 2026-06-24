# Intervenções Manuais — Sprints 04 → 08

Itens que **exigem ação humana** (contas externas, chaves, DNS, decisões de negócio/legais,
hardware) e que **eu não consigo executar por você**. Para cada item: o que é, por que é manual,
o que você precisa providenciar, e onde o valor entra no sistema.

Convenção de status do código:
- 🟢 **Código pronto** — só falta você plugar credencial/conta.
- 🟡 **Código parcial** — falta implementação + sua ação.
- 🔴 **Decisão/recurso externo** — depende de conta/contrato/DNS/cluster antes de codar a verificação.

---

## Sprint 04 — Admin Production Polish

### M4.1 — Credenciais de e-mail (SMTP / SendGrid) 🟢
- **Por que manual:** precisa de conta de provedor de e-mail e segredo real.
- **Providenciar:** SMTP host/porta/usuário/senha **ou** API key SendGrid; um remetente verificado.
- **Onde entra:** form em `/configuracoes` (aba e-mail) → salva em `Store`/settings; botão "Testar envio".
- **Verificação:** enviar e-mail de teste para uma caixa real e confirmar entrega (cair em spam = falta M8.8 SPF/DKIM).

### M4.2 — Domínio próprio (CNAME/TXT) 🔴
- **Por que manual:** você precisa ser dono de um domínio e editar DNS no registrador.
- **Providenciar:** domínio (ex.: `minhaloja.com.br`), acesso ao painel DNS, e o **hostname/IP alvo da plataforma** (só existe depois de M8.1/M8.5).
- **Onde entra:** registro `CNAME` (subdomínio) ou `A` (apex) → ingress da plataforma; `TXT` para verificação de posse.
- **Bloqueio:** sem ingress de produção + wildcard TLS (Sprint 08) a verificação não tem alvo. Em dev funciona só por slug.

### M4.3 — Stripe test/live toggle 🟢
- **Por que manual:** chaves de API são segredos da sua conta Stripe.
- **Providenciar:** conta Stripe; chaves **test** (`pk_test_`/`sk_test_`) e, para live, conta ativada (verificação de empresa/CNPJ) com chaves `pk_live_`/`sk_live_`.
- **Onde entra:** settings da loja / env `STRIPE_SECRET_KEY`; toggle no `/integracoes`.

### M4.4 — Refund real em sandbox (quality gate) 🔴
- **Por que manual:** precisa de cobrança real de teste no provedor para então estornar.
- **Providenciar:** conta sandbox Stripe **ou** MercadoPago; um pagamento de teste aprovado.
- **Onde entra:** cancelar pedido pago → `provider.refund_payment` (já implementado em `orders.py`). Validar status `refunded` no pedido.

> Itens 4.x **puramente de código** (sem intervenção): SKU único no import (✅ feito), inspector/retry de webhook, RMA UI, segmentos custom, bulk invite UI, auditoria de mocks no dashboard. Verificar webhook retry usa endpoint externo tipo `webhook.site` (manual leve).

---

## Sprint 05 — Billing → Lucro Real

### M5.1 — Produtos & Prices no Stripe 🔴
- **Por que manual:** os planos vivem no Stripe Dashboard.
- **Providenciar:** criar um **Product** por plano e um **Price** (recorrente) por ciclo; copiar os `price_id` (`price_...`).
- **Onde entra:** config dos planos (`domain/plans.py` / env) mapeando plano → `price_id`.

### M5.2 — Webhook de billing no Stripe 🔴
- **Por que manual:** registro do endpoint e o signing secret são feitos no Dashboard.
- **Providenciar:** no Stripe → Developers → Webhooks → adicionar URL pública `https://SEU_DOMINIO/api/v1/webhooks/stripe`; assinar eventos: `checkout.session.completed`, `invoice.paid`, `invoice.payment_failed`, `customer.subscription.updated`, `customer.subscription.deleted`. Copiar `whsec_...`.
- **Onde entra:** env `STRIPE_WEBHOOK_SECRET` (validação de assinatura em `webhooks/stripe.py`).
- **Dev local:** `stripe listen --forward-to localhost:8000/api/v1/webhooks/stripe` (precisa do Stripe CLI logado).

### M5.3 — Billing Portal (self-serve) 🔴
- **Por que manual:** configuração no Dashboard.
- **Providenciar:** Stripe → Settings → Billing → Customer portal: ativar, escolher produtos permitidos, comportamento de **proration** e cancelamento.
- **Onde entra:** botão "Gerenciar assinatura" em `/assinatura` chama a API que cria a sessão do portal.

### M5.4 — Ciclo completo em sandbox (quality gate) 🔴
- **Por que manual:** exige cartões de teste + **Test Clocks** do Stripe para simular vencimento/dunning.
- **Providenciar:** cartões de teste (`4242...` aprova, `4000 0000 0000 0341` falha em cobrança recorrente), Test Clock para avançar o tempo.
- **Validar:** assinar → cobrar → bater limite (bloqueio+upsell) → upgrade (proration) → falha (dunning→suspend) → pagar (reativa).

### M5.5 — NF-e / impostos BR (decisão) 🔴
- **Por que manual:** decisão de negócio + provedor fiscal + dados legais.
- **Providenciar (se entrar):** conta em provedor (ex.: Focus NFe, eNotas, NFe.io), certificado digital A1/A2, regime tributário, CNPJ.
- **Recomendação:** manter **fora** das Sprints 04-08; registrar como épico separado.

---

## Sprint 06 — Storefront Avançado & Conversão

### M6.1 — WhatsApp 🟡/🔴
- **Sem conta (já dá):** links `wa.me` e mensagens PT-BR prontas (carrinho compartilhável, venda assistida) — só código.
- **Envio automatizado (decisão+conta):** WhatsApp Business API via Meta Cloud API, Twilio ou 360dialog → número aprovado, templates aprovados pela Meta, token. Só se quiser disparo automático de campanhas.
- **Recomendação:** lançar com `wa.me` (zero custo) e adiar a API oficial.

### M6.2 — SEO: Search Console & validação 🔴
- **Por que manual:** verificação de posse de domínio e submissão.
- **Providenciar:** Google Search Console (verificar domínio via DNS TXT), submeter `sitemap.xml`; validar JSON-LD no Rich Results Test.
- **Onde entra:** `sitemap.ts`/metadata são código; a submissão e o monitoramento são manuais.

### M6.3 — LGPD: textos legais 🔴
- **Por que manual:** conteúdo jurídico é responsabilidade do lojista.
- **Providenciar:** texto da Política de Privacidade, Termos, e copy do banner de consentimento. Idealmente revisão jurídica.
- **Onde entra:** componente de cookie consent + páginas estáticas (banner/export/delete são código).

---

## Sprint 07 — Performance, A11y, QA & E2E

### M7.1 — Lighthouse ≥90 (perf/a11y/SEO) 🟡
- **Por que parcial:** rodar é tooling (lhci); atingir as metas é iterativo e às vezes depende de assets/CDN reais.
- **Providenciar:** decidir orçamento de bundle e CDN de imagens; rodar `lhci autorun` localmente/CI.

### M7.2 — Safari real + Sign in with Apple 🔴
- **Por que manual:** Safari só roda em macOS/iOS; Apple OAuth exige conta paga.
- **Providenciar:**
  - **Apple Developer Program** (~US$99/ano): App ID, **Services ID**, chave de Sign in with Apple (`.p8`), domínios/redirect URLs registrados, verificação de domínio (arquivo no `/.well-known`).
  - **Safari real:** um Mac/iPhone **ou** conta BrowserStack/Sauce Labs/LambdaTest.
- **Onde entra:** env das credenciais Apple OAuth; o teste E2E em Safari roda na device farm.

### M7.3 — Cross-browser device farm (opcional) 🔴
- **Providenciar:** conta BrowserStack/LambdaTest se quiser matriz ampla além do Playwright local.

### M7.4 — Gates de CI (GitHub Actions) 🟡
- **Por que manual:** segredos do CI são configurados no GitHub.
- **Providenciar:** em GitHub → Settings → Secrets: `DATABASE_URL`/serviços, chaves de teste, tokens. Os workflows YAML são código.

---

## Sprint 08 — Infra de Produção & Go-Live

### M8.1 — Cluster Kubernetes 🔴
- **Providenciar:** cluster gerenciado (GKE/EKS/AKS/DigitalOcean/Linode) + `kubeconfig`. Os manifests `infra/k8s/**` são código; aplicar exige cluster real e `kubectl` autenticado.

### M8.2 — Gestão de segredos 🔴
- **Providenciar:** instalar Sealed Secrets **ou** Vault no cluster; gerar e **rotacionar** os valores de produção (DB, JWT, Stripe, e-mail, storage).

### M8.3 — Sentry 🟢
- **Providenciar:** conta Sentry → projeto → **DSN**.
- **Onde entra:** env `SENTRY_DSN` (init em `core/telemetry.py`).

### M8.4 — OpenTelemetry collector 🔴
- **Providenciar:** backend de traces (Grafana Cloud/Tempo, Honeycomb, Datadog) → endpoint OTLP + token.
- **Onde entra:** env do exporter OTel.

### M8.5 — Domínio + TLS de produção 🔴
- **Providenciar:** registrar domínio, apontar DNS para o ingress, emitir certificado (Let's Encrypt via cert-manager/Caddy). Pré-requisito do M4.2.

### M8.6 — Postgres gerenciado + backups 🔴
- **Providenciar:** instância gerenciada (RDS/Cloud SQL/Neon/Supabase) com backups automáticos ligados.
- **Validar:** executar **restore** num ambiente limpo (quality gate de backup/restore) e validar downgrade Alembic.

### M8.7 — Object storage para mídia 🔴
- **Providenciar:** bucket S3/Cloudflare R2/DO Spaces + chaves de acesso.
- **Onde entra:** env de storage (endpoint, bucket, key/secret) para upload de imagens.

### M8.8 — Deliverabilidade de e-mail (SPF/DKIM/DMARC) 🔴
- **Providenciar:** registros DNS no domínio remetente (ou "Domain Authentication" do SendGrid). Sem isso, e-mail cai em spam mesmo com M4.1 ok.

### M8.9 — Pagamentos em produção (go-live financeiro) 🔴
- **Providenciar:** ativação **live** do Stripe (verificação empresa/CNPJ) e/ou credenciais de produção do MercadoPago/PIX; conta bancária/recebedor aprovado.

### M8.10 — Load test + security review 🟡
- **Providenciar:** definir alvo de carga; rodar k6/Locust no caminho de checkout; revisão de segurança (interna ou contratada). Tooling é código; a execução/aprovação é manual.

### M8.11 — 1 loja real transacionando 🔴
- **Por que manual:** é o objetivo de negócio final.
- **Providenciar:** um lojista real com CNPJ, conta de recebimento aprovada, catálogo real; executar compra ponta-a-ponta (PIX + cartão + boleto) com monitoração ativa.

---

## Resumo — o que depende de você, agrupado

| Recurso a obter | Habilita |
|---|---|
| Conta Stripe (test + live, Products/Prices, webhook, portal) | M4.3, M4.4, M5.1-5.4, M8.9 |
| Provedor de e-mail (SMTP/SendGrid) + DNS SPF/DKIM | M4.1, M8.8 |
| Domínio + acesso DNS | M4.2, M6.2, M8.5 |
| Apple Developer + Safari/device farm | M7.2, M7.3 |
| Cluster K8s + secrets manager + Postgres gerenciado + storage | M8.1, M8.2, M8.6, M8.7 |
| Sentry + OTel backend | M8.3, M8.4 |
| Textos legais LGPD; decisão NF-e; lojista real | M6.3, M5.5, M8.11 |

> Tudo que **não** está aqui é código que eu implemento sem você. Os itens acima são os
> bloqueadores externos reais para o go-live.
</content>
