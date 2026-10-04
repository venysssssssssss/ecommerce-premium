# FastShopping Landing — Design State

SURFACE: PERSUADE + EXPERIENCE (primary art director: Taste)
DESIGN THESIS: "Clareza em velocidade de venda." Sinais entram, clareza emerge, todo dado resolve em ação. O hero é um campo de controle de comércio vivo feito de UI real — não mockup genérico.

## LOCKED BRAND RULES
- Tokens: brand.css = fonte (Ink scale, green #00E599 press #00B87C text #00875C, Ink #0A0A0B)
- Proporção: 70% branco / 25% Ink / 5% verde-sinal. Verde = pontuação.
- Fonts (next/font): Bricolage Grotesque 500–800 (display, tracking -0.03em), Hanken Grotesk 400–700 (corpo), JetBrains Mono 400–600 (dados/eyebrow)
- Logo: packages/ui/src/brand/Logo.tsx (viewBox 0 0 34 32, skewX -13°, terceira barra verde)
- Radii: 8/12/18/28/pill. Shadows sm/md/md-lg contidas. Ease-out cubic-bezier(0.16,1,0.3,1); cinematográfico cubic-bezier(0.22,1,0.36,1)
- Voz: PT-BR curto, específico, acionável. Sem hype, sem prova inventada.

## VERIFIED PRODUCT TRUTH
- Planos (apps/api/src/domain/plans.py): Starter R$89 (300 prod, 1 loja, 3 usuários, 2% taxa), Growth R$249 (3k prod, 3 lojas, 10 usuários, 1%, funil/cohort/ABC/insights/multi-brand), Scale R$599 (ilimitado, 10 lojas, 0.5%, export+API)
- Trial: TRIAL_DAYS=20, trial cai no Growth → CTA "Testar grátis por 20 dias"
- Insights reais (admin dashboard): "1 pedido pago aguardando envio", "2 produtos com estoque parado — criar promoção Pix", "Produto campeão — destacar na home"
- Rotas app: admin /login (Entrar), /onboarding (Criar loja). Marketing app links via NEXT_PUBLIC_ADMIN_URL.
- Pagamentos: PIX/cartão/boleto via Stripe/Mercado Pago com configuração do lojista — copy sem implicar que a FS é instituição de pagamento.
- Loja em minutos: onboarding real = dados → template → tema → produtos → no ar.

## DESIGN_VARIANCE: HIGH controlado · MOTION_INTENSITY: HIGH hero / MEDIUM resto · VISUAL_DENSITY: MEDIUM

## SECTION NARRATIVE
1. Hero — campo de controle de comércio vivo (linha de receita SVG desenhando, chips de eventos Pix/pedido/estoque, barras do logo como eco). Headline: "Cada número tem um próximo passo."
2. Chaos→Clarity — seção Ink-950: ruído (pedidos, estoque, anúncios, frete) colapsa em 3 ações.
3. Insights automáticos — cards reais do admin: dado → contexto → ação.
4. Infraestrutura — camadas do sistema (Catálogo→Checkout→Pagamentos→Pedidos→Estoque→Clientes→Relatórios) como mapa conectado, não grid de cards.
5. Vitrines — uma plataforma, marcas que não parecem iguais (temas Hangar/Obra/Bossa/presets reais como renders CSS com paleta+fonte reais).
6. Planos — editorial/tablet, dados de plans.py, Growth recomendado.
7. CTA final + footer minimal.

## HERO CONCEPT
Viewport cheio claro. Eyebrow mono "MOTOR DE VENDAS · E-COMMERCE BRASIL". H1 Bricolage "Cada número tem um próximo passo." Sub: loja, pedidos, estoque, pagamentos e decisões no mesmo sistema. CTA pill verde "Começar agora" + ghost "Ver a plataforma". Abaixo/direita: painel de controle composto (linha de receita animada + stream de eventos + métricas mono) que ganha vida em sequência 0–1300ms.

## MOTION STRATEGY
CSS puro (zero deps novas): keyframes transform/opacity, SVG stroke-dashoffset, delays encadeados. prefers-reduced-motion reduz tudo para estados finais. Sem parallax, sem scroll hijack.

## CURRENT REVIEW
Landing marketing 3D implementada: Canvas R3F persistente + máquina de cenas por scroll (hero/flow/insight/control/stores/calm/final). Hero DOM = copy + chips; palco é o cluster 3D. Seções claras transparentes sobre o mundo; capítulos escuros translúcidos. Ver `.design/SCENE_MAP.md` e `.design/PRODUCT_MAP.md`.

KNOWN DEFECTS: sandbox CI/browser headless sem WebGL (contexto não cria) — validação visual do 3D exige browser com GPU; fallback DOM validado e sem erros de console.
NEXT ACTION: revisão visual do 3D em browser local (`npm run dev` :3020); se aprovado, audit final Hallmark.
