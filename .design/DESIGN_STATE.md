# FastShopping Landing — Design State (redesign "Da vitrine ao próximo passo" — SHIP 2026-10)

SURFACE: PERSUADE + EXPERIENCE (Taste = direção de arte; Impeccable = craft; Hallmark = auditoria)
DESIGN THESIS: **Uma venda inteira atravessa a página.** O "Commerce Signal" (nó verde com
rastro #00E599) nasce na vitrine, vira carrinho, checkout, Pix, pedido, estoque, cliente,
número, ação e volta no loop de relacionamento. 11 atos fecham o arco: hero monumental →
jornada da venda → vitrines reais → venda assistida → sala de controle → cada número →
relacionamento → escala → onboarding → planos → "Venda. Entenda. Aja."

## LOCKED BRAND RULES (preservadas)
- Tokens: --ink-* escala neutra; verde-sinal #00E599 / press #00B87C / text #00875C; Ink #0A0A0B.
- ~70% branco, ~25% Ink (capítulos escuros: venda/pix/loop/closing), ~5% verde (sinal/ação).
- Bricolage Grotesque (H1, -0.035em), Hanken Grotesk (corpo), JetBrains Mono (dados/eyebrow).
- Radii 8/12/18/28/pill; sombras contidas; ease-out (0.16,1,0.3,1) micro, (0.22,1,0.36,1) macro.
- Copy PT-BR curta, operacional. Números exclusivamente do código (plans.py/growth.py).

## VERIFIED PRODUCT TRUTH EM USO
- Planos: 89/249/599 (2%/1%/0,5%), limites reais; trial 20 d cai no Growth.
- Growth actions verbatim: pedido pago aguardando envio / estoque parado — criar promoção Pix / ABC campeão.
- Assisted V1: admin → reserva 30min → pedido AS → Pix + link → mensagem wa.me pronta (DEEP-LINK, não API).
- Checkout: CPF/CNPJ validado, retirada/CEP, Pix/cartão/boleto/na-retirada; Stripe/MP (chaves do lojista; simulação default fora de produção).
- Templates verbatim: product_recommendation, abandoned_cart, pix_pending, order_paid, ready_for_pickup, flash_promo, post_sale_review.
- Onboarding: 5 passos reais (dados → template → tema → produtos → publicar).
- NÃO anunciar: WhatsApp API, cohort UI, heat real, conversion real, depoimentos.

## QC SHIPPED
- Pre-flight/dial: VARIANCE 8 · MOTION 7 · DENSITY 4.
- Hallmark responsive: ox=0 em 360/375/414/640/768/390/1024/1440; botões 1-linha; sem overflow.
- Sem WebGL: fundos Ink sólidos unconditionais; página completa; 0 pageerror (validado).
- Reduced-motion: canvas off; anims colapsadas; estados finais.
- Impeccable detector: [] (zero findings).
- Bundle: página 241kB (First Load 339kB); capturas otimizadas (admin → jpg q4/148K; sem PNG pesado).
- Prod build OK (Next 14.2.35, static).

## JUGAMENTO HALLMARK (pre-emit stamp)
/* Hallmark · landing · genre: modern-minimal × commerce BR · theme: custom Ink/Paper+Signal Green
 * P4 H5 E4 S5 R4 V4 · honest copy: sem números inventados · single signal entity */

## KNOWN LIMITS (não bloqueiam)
- 3D visual: GPU-less sandbox valida estrutura/fallback; revisão estética fina do WebGL
  em browser com GPU local (npm run dev :3020, ?debug3d).
- world "insight/loop/scale" scenes leves; refinement futuro: spring no signal trail.

NEXT: revisão visual local do 3D em GPU (opcional); A/B da headline hero.
