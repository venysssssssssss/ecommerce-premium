# FastShopping — Session Context

## Current Task
Redesign definitivo de `apps/marketing` shipado: narrativa "Da vitrine ao passo"
(commerce OS) com 11 atos, Commerce Signal 3D e proof do produto real
(capturas Playwright de admin+storefront em `public/captures/`). Build/types/checks verdes.

## Key Decisions
- Fundos Ink capítulos escuros incondicionais (venda/pix/loop/closing); WebGL só translúcido — sem 3D, página íntegra (gate validado, 0 pageerror).
- Sinal único (`three/commerce-signal.tsx`) atravessa todas as cenas; verde significa "a venda passou por aqui".
- Provas 100% reais: snapshot e2e do admin (crop -2% do aviso de e-mail) + vitrine em execução (sf-plp/pdp/cart/checkout); nada fabricado.
- Cohort UI, WhatsApp API, conv-rate: NÃO prometidos (PRODUCT_MAP anti-claims).

## Next Steps
- Revisão estética fina do WebGL em GPU local (sandbox não tem contexto; ? debug3d).
- A/B headline hero ("Da vitrine ao próximo passo." vs "Sistema único de ponta a ponta").
- Condensar docs/prints废旧 (re-fazer após próximo ciclo de design).
