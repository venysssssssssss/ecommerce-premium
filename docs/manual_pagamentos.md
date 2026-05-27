# Manual de Configuração de Pagamento e Go-Live (Ações Manuais)

Para que a plataforma e-commerce funcione completamente em produção, o **Proprietário da Plataforma (SaaS)** e os **Lojistas (Tenants)** precisam realizar configurações manuais fora do código.

---

## 1. Configurações da Plataforma SaaS (Faturamento dos Tenants)
Estas etapas devem ser feitas pelo administrador/dono da plataforma para gerenciar assinaturas mensais dos lojistas:

1. **Conta Stripe**: Criar uma conta jurídica no painel do [Stripe](https://stripe.com).
2. **Obter Chaves**: Acessar o menu *Desenvolvedores -> Chaves de API* e copiar:
   - `STRIPE_SECRET_KEY`
   - `STRIPE_PUBLISHABLE_KEY`
3. **Cadastrar Planos (Produtos)**:
   - Criar 3 produtos no painel do Stripe correspondentes aos planos:
     - **Starter** (e.g., R$ 49,90/mês)
     - **Pro** (e.g., R$ 99,90/mês)
     - **Premium** (e.g., R$ 199,90/mês)
   - Copiar os IDs de preço gerados (iniciados com `price_...`) e configurar no `.env` da API correspondente à variável de cada plano.
4. **Configurar Webhook de Assinatura**:
   - Cadastrar um endpoint de webhook no painel do Stripe apontando para:
     `https://api.seudominio.com/api/v1/webhooks/stripe`
   - Selecionar os seguintes eventos:
     - `checkout.session.completed`
     - `customer.subscription.deleted`
     - `invoice.payment_succeeded`
   - Copiar a chave secreta gerada do webhook (iniciada com `whsec_...`) e configurar no `.env` como `STRIPE_WEBHOOK_SECRET`.

---

## 2. Configurações dos Lojistas (Venda final ao cliente - Tenants)
Cada lojista precisa configurar suas próprias chaves de pagamento e e-mail no painel administrativo `/admin` da sua loja.

### A. Integração de Pagamento
*   **Mercado Pago (PIX / Boleto)**:
    1. Acessar o painel do [Mercado Pago](https://www.mercadopago.com.br) com a conta comercial da loja.
    2. Ir em *Suas Integrações -> Credenciais* e obter o **Access Token** de produção.
    3. Ir em *Integrações -> Webhooks*, configurar a URL apontando para:
       `https://api.seudominio.com/api/v1/webhooks/payment/mercado_pago?store_slug={store_slug}`
    4. Ativar o evento `payment` e salvar.
    5. Inserir o **Access Token** e a chave secreta do webhook no painel administrativo da loja (menu *Configurações -> Pagamento*).
*   **Stripe (Cartão de Crédito)**:
    1. Acessar o painel do [Stripe](https://stripe.com).
    2. Obter `Publishable Key` e `Secret Key` em *Developers -> API Keys*.
    3. Configurar um webhook no painel do Stripe apontando para:
       `https://api.seudominio.com/api/v1/webhooks/payment/stripe?store_slug={store_slug}`
    4. Ativar o evento `checkout.session.completed`.
    5. Inserir as chaves e o segredo do webhook no painel administrativo da loja (menu *Configurações -> Pagamento*).

### B. Integração de E-mail Transacional (SMTP)
Para que os clientes recebam confirmações de pedidos e convites de membros, o lojista deve cadastrar as credenciais de SMTP de um serviço transacional (e.g., SendGrid, Resend, Amazon SES, Mailgun):
1. Cadastrar e validar o domínio remetente no provedor de e-mail escolhido.
2. Gerar credenciais SMTP (Host, Porta, Usuário e Senha).
3. Acessar o painel administrativo (menu *Configurações -> E-mail*) e preencher os dados.
4. Clicar em **Testar Conexão** para validar.

---

## 3. Configuração de Domínio Customizado
Para que um lojista use seu próprio domínio (e.g., `www.lojadocliente.com.br`):
1. O lojista deve apontar o registro do tipo **A** de sua DNS para o endereço IP do servidor Caddy da plataforma.
2. O lojista insere o domínio no painel de configurações.
3. O servidor Caddy irá consultar automaticamente a API da plataforma para verificar se o domínio está cadastrado e ativo. Se validado, emitirá e renovará o certificado SSL automaticamente (On-Demand TLS).
