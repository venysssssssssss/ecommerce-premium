# Playbook E2E — Deploy, Marca & Go-to-Market

> **Para quem:** fundador solo, capital ≈ R$0, baseado em **Feira de Santana – BA**.
> **O que é:** plano completo para colocar a aplicação no ar gastando o mínimo possível
> (idealmente só os **R$40/ano** do domínio), construir uma marca de verdade e conquistar
> os primeiros clientes pagantes na sua própria cidade.
>
> **Como ler:** o documento vai do concreto (qual VM comprar / como subir) ao estratégico
> (marca, posicionamento, aquisição). Pode executar de cima para baixo. Datas e preços
> conferidos em **junho/2026** — revalide antes de comprar qualquer coisa.

---

## 0. Sumário executivo (TL;DR)

1. **Não compre VM agora.** Suba na **Oracle Cloud Always Free (ARM Ampere A1)** — 2 OCPUs +
   12 GB RAM grátis para sempre. Sua stack inteira cabe. Custo: **R$0**.
2. **Único gasto obrigatório:** domínio **`.com.br` no Registro.br = R$40/ano** (pode registrar
   com CPF, sem precisar de empresa aberta).
3. **Plano B (servidor próprio):** um PC/mini-PC velho em casa + **Cloudflare Tunnel** (grátis,
   sem IP público, sem abrir porta no roteador). Custo = só energia.
4. **Mercado:** e-commerce BR deve passar de **R$258 bi em 2026**; PIX já é o meio de pagamento
   nº1 dos lojistas. Feira de Santana tem **660 mil habitantes, 3º maior PIB da Bahia (R$17,3 bi),
   50 mil+ empresas ativas** e abre **~291 CNPJs/mês**. Mercado-alvo gigante e digitalmente carente.
5. **Posicionamento:** a plataforma **local, PIX-first, com gente de verdade no WhatsApp**, mais
   barata que Nuvemshop/Shopify, que **monta a loja do lojista para ele** (onboarding assistido).
6. **GTM zero-budget:** venda founder-led, porta a porta no comércio de Feira, WhatsApp + Instagram,
   parcerias (contadores, CDL/Sebrae), e os primeiros 10 clientes de graça em troca de depoimento.

---

## 1. O que você está colocando no ar (entenda a stack antes de escolher a VM)

A aplicação não é um site simples — é uma **plataforma SaaS multi-tenant** de e-commerce. Os
serviços que precisam rodar:

| Serviço | Função | RAM típica |
|---|---|---|
| **API** (FastAPI/uvicorn) | núcleo: catálogo, checkout, billing, multi-tenant | ~512 MB |
| **Worker** (arq) | filas: notificações, dunning, reindex, cobrança | ~256 MB |
| **PostgreSQL** | banco principal (schema `thuram`) | ~1 GB |
| **Redis** | rate-limit, idempotência, fila | ~256 MB |
| **Meilisearch** | busca de produtos | ~512 MB *(opcional no início)* |
| **MinIO** | armazenamento de imagens | ~256 MB *(opcional — ver abaixo)* |
| **Storefront** (Next.js) | loja do cliente | ~512 MB |
| **Admin** (Next.js) | painel do lojista | ~512 MB |
| **Caddy** | proxy reverso + TLS automático | ~64 MB |

**Total realista: ~4–5 GB.** Por isso o free tier de 12 GB da Oracle é folgado e o de 1 GB de
muita gente **não serve**.

**Enxugar para o bootstrap (recomendado no começo):**
- **Tirar Meilisearch** → usar a busca *full-text* nativa do Postgres enquanto o catálogo é pequeno.
  Volta quando a busca virar gargalo de verdade.
- **Tirar MinIO** → servir imagens do disco via Caddy, ou usar **Cloudflare R2** (10 GB grátis).
  MinIO é overkill com 5 lojistas.

> Cortar esses dois deixa a stack em ~3 GB — cabe até no plano B (PC em casa).

---

## 2. Análise de mercado — Brasil, Bahia, Feira de Santana

### 2.1 Macro (Brasil)
- Varejo digital cresceu **~35% em 2025**, faturando >R$6,5 bi; projeção de ultrapassar
  **R$258 bi em 2026** (+10% a/a).
- **PIX superou o cartão de crédito** e virou o principal meio de pagamento dos lojistas em 2025;
  2026 traz **Pix Automático** (assinaturas) e **Pix por aproximação**.
- Micro e pequenas empresas tiveram explosão de vendas online pós-pandemia; a barreira agora é
  **ferramenta acessível + saber operar**, não a vontade de vender.

**Leitura:** o vento está a favor. Pagamento já é resolvido (PIX nativo, que você já tem). O que
falta no mercado é **plataforma barata + mão na massa para quem não é técnico**.

### 2.2 Micro (Feira de Santana – seu campo de batalha)
- **660,8 mil habitantes** — maior cidade do interior do Norte/Nordeste; **3º maior PIB da Bahia
  (~R$17,3 bi)**, atrás só de Salvador e Camaçari.
- **60% do valor adicionado vem de serviços**; comércio muito diversificado (**74 modalidades**).
- **50 mil+ empresas ativas**; abre **~291 novos CNPJs/mês**; é polo que **atende +80 cidades** do
  interior — ou seja, quem vende em Feira vende para a região toda.
- Segmento que mais abre empresa: **comércio e reparação de veículos/motos (38,8%)** — autopeças,
  acessórios, oficinas. Pista de nicho inicial.

**Leitura:** você está dentro de um dos maiores hubs comerciais do Nordeste, com fluxo constante de
novos negócios, e a maioria desses lojistas **ainda vende só no balcão e no WhatsApp**, sem loja
online própria. Esse é o seu oceano.

### 2.3 Concorrência e o gap (onde você ganha)

| Plataforma | Entrada | Planos | Fraqueza explorável |
|---|---|---|---|
| **Nuvemshop** | grátis (limitado) | R$69 / R$164 / R$449 | suporte massificado, genérico, sem rosto local |
| **Loja Integrada** | grátis (limitado) | a partir de R$43/mês | idem, foco DIY |
| **Shopify** | US$19 (~R$102+) | até milhares de R$ | **em dólar**, gringo, sem PIX nativo de verdade, suporte em inglês |

**Seu gap (3 frentes):**
1. **Local & humano** — você é de Feira, fala a língua do lojista, atende no WhatsApp, vai na loja.
   As big techs nunca farão isso. É sua vantagem injusta.
2. **PIX-first de verdade** — checkout pensado para PIX (que já é o nº1), não cartão importado.
3. **"Eu monto pra você"** — onboarding assistido: você cadastra os produtos do primeiro cliente,
   tira as fotos, configura o frete. O lojista não-técnico não larga de quem resolve por ele.

> Você **não vai ganhar de Shopify em features**. Vai ganhar em **proximidade, preço e serviço**.
> Mercado de nicho geográfico + atendimento é onde o solo founder vence o gigante.

---

## 3. Estratégia de deploy — decisão por fases

A regra: **gaste R$0 até ter cliente pagando.** Suba a infra mais barata que aguente produção,
e só troque quando a dor (ou a receita) justificar.

### 3.1 Comparativo das opções

| Opção | Custo/mês | Prós | Contras | Quando usar |
|---|---|---|---|---|
| **Oracle Cloud Free (ARM A1)** | **R$0** | 2 OCPU + 12 GB grátis p/ sempre; IP público; aguenta a stack | capacidade ARM às vezes lota na hora de criar; exige cartão p/ verificação | **Recomendado — Fase 0/1** |
| **Servidor próprio + Cloudflare Tunnel** | só energia | controle total; sem limite de RAM (depende do PC) | depende da sua luz/internet; você é o SRE | Plano B / lab / backup |
| **Render (free)** | R$0 | simples; Postgres grátis | **web service dorme após 15 min**; Postgres free **expira em 30 dias** | só protótipo, **não** produção |
| **Railway** | ~US$5 | ótimo DX; deploy rápido | crédito free (~US$1/mês) não mantém serviço 24/7 | quando tiver receita e quiser comodidade |
| **Fly.io** | ~US$2/VM | baixa latência; multi-região | sem free tier novo; exige cartão | escala geográfica futura |
| **VPS pago (Hostinger BR / Contabo)** | R$28–40 | região São Paulo (baixa latência BR); previsível | custo fixo mensal | quando Oracle apertar e houver caixa |

**Veredito:**
- **Comece na Oracle Free ARM.** É a única opção *grátis* que roda a stack inteira em produção.
- **Tenha o Plano B montado** (PC em casa + Tunnel) caso a Oracle te negue capacidade ARM.
- **Quando faturar**, migre para **Hostinger VPS (~R$28–39/mês, região Brasil)** por latência e
  previsibilidade — a migração é o mesmo `docker compose`.

> ⚠️ **Nota Oracle (jun/2026):** a partir de **15/06/2026** o teto do A1 grátis caiu de 4 OCPU/24 GB
> para **2 OCPU/12 GB**. Ainda cabe a stack enxuta (§1). Se sua conta foi criada antes, edite o
> *shape* para o novo limite ou a instância fica parada.

---

## 4. Passo a passo — Deploy na Oracle Cloud Free (caminho recomendado)

> Pré-requisito: cartão de crédito (só para verificação anti-fraude; o tier Always Free não cobra).

1. **Criar conta** em oracle.com/cloud/free → escolher a *home region* mais perto (ex.: **Brazil
   East – São Paulo** `sa-saopaulo-1`, ou Vinhedo `sa-vinhedo-1`).
2. **Criar instância ARM**: Compute → Instances → Create.
   - Shape: **Ampere A1 Flex** → 2 OCPUs, 12 GB RAM.
   - Imagem: **Ubuntu 22.04 LTS (aarch64)**.
   - Salve a **chave SSH privada**.
   - Se der "out of capacity", tente outra *availability domain* ou outro horário; é comum.
3. **Rede (Security List / VCN)**: liberar entrada nas portas **80** e **443** (`0.0.0.0/0`).
   Mantenha a **22** restrita ao seu IP. *Não* abra 5432/6379/9000 para a internet.
4. **Firewall do SO** (Ubuntu usa `iptables`/`netfilter` por padrão na Oracle):
   ```bash
   sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 80 -j ACCEPT
   sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 443 -j ACCEPT
   sudo netfilter-persistent save
   ```
5. **Instalar Docker + Compose**:
   ```bash
   curl -fsSL https://get.docker.com | sh
   sudo usermod -aG docker $USER && newgrp docker
   ```
6. **Clonar o projeto** e configurar produção:
   ```bash
   git clone <seu-repo> && cd ecommerce-premium
   cp .env.production.example .env.production
   ```
   Preencha **todos** os `__CHANGE_ME__` seguindo `docs/runbooks/production-deploy-checklist.md`
   (§1): `API_SECRET_KEY` ≥32 chars, senhas fortes, `ENVIRONMENT=production`, `METRICS_TOKEN`,
   provedor de pagamento real (MP/Stripe). *(Lembre: `production_checks` recusa boot com defaults.)*
7. **Subir**:
   ```bash
   docker compose --env-file .env.production up -d --build
   make migrate            # alembic upgrade head
   docker compose exec api python -m src.scripts.seed --tenant-only
   ```
8. **Smoke test** (checklist §4): `GET /health/deep` tudo `ok`, `GET /ready` 200, storefront e admin
   abrindo, uma compra PIX de teste virando pedido.
9. **DNS + TLS**: aponte o domínio (próximo passo) para o IP público; o **Caddy emite o certificado
   sozinho** (on-demand TLS). Confirme cabeçalhos de segurança com `curl -I https://seudominio.com.br`.

> Backups: agende `scripts/backup.sh` no cron (diário) e jogue uma cópia para **Cloudflare R2 /
> outro lugar** (off-host). Teste o restore uma vez — ver `production-deploy-checklist.md` §5.

---

## 5. Passo a passo — Plano B: servidor dedicado próprio (open source, em casa)

Quando faz sentido: você tem um PC/notebook/mini-PC parado, quer custo zero de hospedagem e não
depende da capacidade ARM da Oracle. Trade-off: **sua internet e energia são o SLA.**

### 5.1 Hardware mínimo
- CPU x86-64 (qualquer i5/Ryzen dos últimos anos) ou ARM (Raspberry Pi 5 8 GB aguenta a stack enxuta).
- **8 GB RAM** (16 GB confortável). **SSD** (nunca HD mecânico para Postgres).
- Conexão com upload decente; **nobreak** ajuda muito (queda de luz = loja fora do ar).

### 5.2 Sistema + stack
1. Instale **Ubuntu Server 24.04 LTS**. Atualize: `sudo apt update && sudo apt upgrade -y`.
2. Docker + Compose (mesmo comando do §4.5).
3. Suba o projeto igual ao §4.6–4.8 (`docker compose --env-file .env.production up -d`).

### 5.3 Expor para a internet **sem IP público** — Cloudflare Tunnel (grátis)
Por que: residência não tem IP fixo, e abrir porta no roteador é risco de segurança. O Tunnel cria
uma conexão **só de saída**, criptografada, da sua máquina para a Cloudflare. **Zero portas abertas,
zero IP público, zero ataque direto.**

1. Tenha o domínio na Cloudflare (nameservers apontando para ela — grátis).
2. Instale o daemon:
   ```bash
   curl -L https://pkg.cloudflare.com/cloudflared-linux-arm64.deb -o cf.deb  # ou amd64
   sudo dpkg -i cf.deb
   cloudflared tunnel login
   cloudflared tunnel create loja
   ```
3. `~/.cloudflared/config.yml` mapeando hostnames para os serviços locais (Caddy na 80):
   ```yaml
   tunnel: <ID-do-tunnel>
   credentials-file: /root/.cloudflared/<ID>.json
   ingress:
     - hostname: seudominio.com.br
       service: http://localhost:80
     - hostname: admin.seudominio.com.br
       service: http://localhost:80
     - service: http_status:404
   ```
4. Rotas DNS + serviço que sobe no boot:
   ```bash
   cloudflared tunnel route dns loja seudominio.com.br
   cloudflared tunnel route dns loja admin.seudominio.com.br
   sudo cloudflared service install
   ```
5. **Segurança extra:** proteja o **/admin** e o **/metrics** com **Cloudflare Access** (SSO no
   edge, antes de chegar na sua casa). O `METRICS_TOKEN` (que já implementamos) continua valendo
   como segunda camada.

> Backup é mais crítico aqui: a casa pega o risco físico inteiro. Dump diário **fora de casa**
> (Cloudflare R2 / Google Drive / outra máquina) é inegociável.

---

## 6. Escolha do domínio

- **Registre `.com.br` direto no Registro.br** — **R$40/ano**, fixo no registro e na renovação,
  sem pegadinha. Pode usar **CPF** (não precisa de CNPJ) e vem com **privacidade WHOIS** para pessoa
  física inclusa.
- **Evite registradoras com "1º ano R$5"** — renovam a R$70–90. O Registro.br é mais barato no longo
  prazo e é a fonte oficial.
- **`.com.br` > `.com` para o seu caso**: passa confiança local ("é daqui, é Brasil"), que casa com
  o posicionamento. Se quiser, registre o `.com` também depois para proteger a marca.
- **Critérios do nome** (ver §7.4): curto, fácil de falar no WhatsApp e digitar errado pouco,
  sem hífen, sem números, disponível como @ no Instagram também.

---

## 7. Brand-Driven E2E — construindo a marca do zero

Marca não é logo. É a **promessa** que faz o lojista de Feira escolher você em vez do gigante. Como
você compete por **confiança e proximidade**, a marca é literalmente o produto.

### 7.1 Propósito (o porquê)
> "Tirar o pequeno comerciante de Feira de Santana e região do balcão para a internet — sem ele
> precisar entender de tecnologia."

### 7.2 Posicionamento (uma frase)
> **"A plataforma de loja online feita pra quem vende no balcão: a gente monta, você vende — com
> PIX, suporte de gente de verdade e preço de Feira, não de São Paulo."**

### 7.3 ICP — cliente ideal (foco cirúrgico no começo)
- **Quem:** lojista de Feira/região, 1–3 lojas físicas, fatura R$10–100 mil/mês, **vende muito por
  WhatsApp**, não tem loja online ou tem uma abandonada.
- **Nicho-praia (beachhead):** comece por **1 vertical** para virar referência — sugestões com base
  no comércio local: **autopeças/acessórios** (segmento que mais cresce), **moda/roupa**, ou
  **eletrônicos/celulares** (alinhado ao próprio domínio "Thuram Cell"). Domine um, depois expanda.
- **Dor:** perde venda fora do horário, vive de print de catálogo no WhatsApp, sem vitrine própria,
  acha Shopify caro/complicado.

### 7.4 Naming (escolha 1, cheque domínio + @Instagram + Registro.br)
Direções:
- **Local/afetivo:** *Vende Feira*, *Loja da Feira*, *Princesa Shop* (Feira = "Princesa do Sertão").
- **Benefício direto:** *Vende Fácil*, *MinhaLoja PIX*, *Bora Vender*, *Loja no Ar*.
- **Marca-mãe + produto:** se "Thuram" for a marca-guarda-chuva, *Thuram Lojas* / *Thuram Commerce*.

Regras: teste falar em voz alta ("manda no *Vende Fácil*"), cheque `.com.br` livre no Registro.br e
o **@ no Instagram** ao mesmo tempo. Não trave semanas nisso — nome bom que está livre **hoje** vence
nome perfeito indisponível.

### 7.5 Identidade visual (mínima, consistente, faça você mesmo)
- **1 cor primária + 1 de apoio + neutros.** Sugestão que conversa com confiança+PIX:
  azul-confiança ou verde-PIX como primária. Defina e **nunca mais mude**.
- **Logo:** wordmark simples (o nome numa fonte forte). Ferramentas grátis: **Canva**,
  **Google Fonts**, paleta no **coolors.co**. Não pague designer agora.
- **Aplique igual em tudo:** favicon do produto, @Instagram, papel de parede do WhatsApp Business,
  assinatura de e-mail, template da loja demo. Consistência > sofisticação.

### 7.6 Tom de voz
- **Direto, caloroso, baiano sem caricatura.** Trata o lojista por "você", explica sem jargão.
- Ruim: "Otimize sua conversão com nosso checkout headless." → Bom: "Sua loja vende sozinha, até de
  madrugada. E cai PIX na hora."

### 7.7 Prova viva da marca: a **loja-demo**
Sua melhor peça de marketing é **uma loja real, bonita, funcionando**, com produtos de verdade de
Feira. Monte uma loja-modelo no seu próprio domínio (`demo.seudominio.com.br`) e use como vitrine em
toda conversa de venda. Mostra mais que qualquer pitch.

---

## 8. Go-to-Market — conquistar os primeiros clientes com R$0

Estratégia: **founder-led sales** (você vendendo na mão), começando pela sua cidade, onde seu
diferencial (local + humano) vale ouro e o CAC é uma caminhada até a loja.

### 8.1 Os 3 primeiros movimentos
1. **Liste 30 lojas-alvo** do seu nicho-praia em Feira (Av. Getúlio Vargas, centro, shoppings,
   feiras). Nome, Instagram, se já vendem online.
2. **Ofereça os 10 primeiros de graça** ("plano fundador"): você monta a loja inteira pra eles
   (produtos, fotos, frete, PIX) em troca de **depoimento + indicação**. São seus *case studies*.
3. **Transforme demo em venda:** mostre a loja-demo + a loja que você montou pra um vizinho dele.
   Prova social local é imbatível.

### 8.2 Canais (todos grátis)
- **Porta a porta / WhatsApp:** o canal nº1 no comércio de Feira. Aborde lojista por lojista.
- **Instagram local:** poste *antes/depois* de lojas que você colocou online; marque os lojistas;
  use geotag Feira de Santana. Conteúdo: "como vender no PIX 24h", dicas para o comércio local.
- **Parcerias de alavancagem:**
  - **Contadores/escritórios de contabilidade** — eles atendem dezenas de lojistas; comissão por
    indicação.
  - **CDL Feira de Santana, Sebrae-BA, associações comerciais** — palestras/oficinas grátis de
    "venda online com PIX" = sala cheia de clientes.
  - **Câmaras de lojistas de shopping/galeria.**
- **Indicação (referral):** todo cliente satisfeito indica 1–2 vizinhos de comércio. Crie incentivo
  (1 mês grátis por indicação que fecha).

### 8.3 Pricing de lançamento
- **Mês 0–2:** grátis para os 10 fundadores (compra depoimento e aprendizado).
- **Depois:** **preço de entrada abaixo da Nuvemshop/Loja Integrada** (ex.: R$29–49/mês) +
  **onboarding assistido pago** (taxa única "monto sua loja", ex.: R$150–300) — isso vira seu caixa
  inicial e é o que o concorrente não entrega.
- Cobre via **PIX recorrente / Pix Automático** (2026) — você dogfood a própria proposta.

### 8.4 Funil e métricas (anote numa planilha, sem ferramenta paga)
`Lojas abordadas → demos feitas → lojas montadas → pagantes → indicações`.
Meta realista 90 dias: **30 abordagens → 10 demos → 5 lojas no ar → 2–3 pagantes**. Foque em
**aprendizado e depoimento** antes de receita.

---

## 9. Roadmap 0→90 dias

| Semana | Foco | Entregável |
|---|---|---|
| 1 | Infra | Oracle Free no ar + domínio `.com.br` + smoke test passando |
| 2 | Marca | Nome + @Instagram + logo Canva + loja-demo publicada |
| 3–4 | Beachhead | Lista de 30 lojas; abordar 10; montar 2 lojas-fundadoras grátis |
| 5–8 | Tração | +8 lojas montadas; coletar depoimentos; ligar referral |
| 9–10 | Monetizar | Ativar plano pago + taxa de onboarding; fechar 2–3 pagantes |
| 11–12 | Alavancar | 1 oficina com CDL/Sebrae; fechar 1 parceria com contador |

---

## 10. Custos — a verdade nua

| Item | Custo | Obrigatório? |
|---|---|---|
| **Domínio `.com.br`** (Registro.br) | **R$40/ano** | ✅ Sim (único de verdade) |
| Hospedagem (Oracle Free ARM) | R$0 | — |
| Cloudflare (DNS/CDN/TLS/Tunnel) | R$0 | — |
| Logo/identidade (Canva/Fonts) | R$0 | — |
| Marketing inicial (founder-led) | R$0 | — |
| **Total para começar** | **≈ R$40/ano** | |

Custos que **só aparecem quando houver receita**: VPS pago BR (~R$28–39/mês) se sair da Oracle,
taxa do gateway de pagamento (% por venda — repasse ao lojista), e seu tempo.

---

## 11. Riscos & mitigação

| Risco | Mitigação |
|---|---|
| Oracle nega capacidade ARM | Plano B pronto (PC em casa + Cloudflare Tunnel) |
| Casa cai (luz/internet) no Plano B | Nobreak + backup off-site + plano de migrar p/ VPS quando faturar |
| Free tier Oracle mudar regras de novo | Stack é `docker compose` → migra p/ Hostinger BR em horas |
| Lojista não-técnico desiste | Onboarding assistido ("eu monto pra você") resolve a objeção raiz |
| Concorrente grande baixa preço | Você não compete em preço puro — compete em **local + humano** |
| Dependência de 1 pessoa (você) | Documente tudo (já temos runbooks); automatize deploy/backup |

---

## 12. Fontes (consultadas em jun/2026)

- Oracle Cloud Free Tier — limites Always Free / ARM A1: [oracle.com/cloud/free](https://www.oracle.com/cloud/free/), [space-node.net — limites 2026](https://space-node.net/blog/oracle-cloud-always-free-limits-2026)
- Registro.br — preço e regras `.com.br`: [registro.br/dominio](https://registro.br/dominio/), [techub.digital — .com.br barato 2026](https://techub.digital/blog/article/dominio-combr-barato-em-2026-onde-registrar-sem-tomar-susto-na-renovacao)
- VPS Brasil / Hostinger / Contabo / Hetzner: [tudosobrehospedagemdesites.com.br — melhor VPS 2026](https://tudosobrehospedagemdesites.com.br/melhor-vps/), [horadecodar.com.br — valor VPS](https://horadecodar.com.br/valor-vps/)
- PaaS free tiers (Render/Railway/Fly): [render.com — free tiers 2026](https://render.com/articles/platforms-with-a-real-free-tier-for-developers-in-2026), [techsy.io — Railway vs Render vs Fly](https://techsy.io/en/blog/railway-vs-render-vs-fly-io)
- Cloudflare Tunnel: [developers.cloudflare.com/tunnel](https://developers.cloudflare.com/tunnel/)
- E-commerce BR / PIX / digitalização PME: [nuvemshop.com.br — tendências 2026](https://www.nuvemshop.com.br/blog/tendencias-do-ecommerce/), [edrone.me — dados e-commerce BR](https://edrone.me/br/blog/dados-ecommerce-brasil), [sebraers — digitalização 2026](https://digital.sebraers.com.br/blog/inovacao/tendencia-2026-digitalizacao-dos-pequenos-negocios/)
- Concorrentes (Nuvemshop/Loja Integrada/Shopify) preços: [nuvemshop.com.br/planos-e-precos](https://www.nuvemshop.com.br/planos-e-precos), [tec4udigital.com — preço Shopify 2026](https://www.tec4udigital.com/post/quanto-custa-shopify)
- Feira de Santana — PIB/empresas/comércio: [interiordabahia.com.br — 3º maior PIB BA](https://interiordabahia.com.br/2025/08/29/feira-de-santana-tem-o-terceiro-maior-pib-da-bahia/), [jornalgrandebahia.com.br — novas empresas](https://jornalgrandebahia.com.br/2025/11/feira-de-santana-registra-mais-de-23-mil-novas-empresas-em-oito-meses-e-reforca-lideranca-como-capital-do-empreendedorismo-da-bahia/), [IBGE Cidades@](https://cidades.ibge.gov.br/brasil/ba/feira-de-santana/panorama)

---

> **Próximo passo concreto:** crie a conta Oracle Free hoje e registre o `.com.br`. Em paralelo,
> liste as 30 lojas. Infra no ar + marca + 30 alvos = você pode estar vendendo em 2 semanas.
