# FastShopping — Landing Marketing

App Next.js 14 (App Router) que serve a landing pública em **http://localhost:3020** (`next dev -p 3020`).

## Como rodar

```bash
npm run dev --workspace @fastshopping/marketing   # dev na porta 3020
npm run build --workspace @fastshopping/marketing # build de produção
npm run typecheck --workspace @fastshopping/marketing
```

> **Nunca rode `build` com o dev server ativo no mesmo workspace.** O build reescreve
> `.next/`, apaga os assets de dev do disco e a página passa a servir HTML 200 com
> todos os `/_next/static/*` em 404 ("página sem CSS"). Cura: matar o dev
> (`fuser -k 3020/tcp`), `rm -rf .next`, subir de novo.

## Tese

**"Da vitrine ao próximo passo."** A página acompanha UMA venda de ponta a ponta:
vitrine → carrinho → checkout → Pix → pedido → estoque → cliente → número → ação
→ relacionamento → escala. Protagonista único: o **Commerce Signal** (nó verde com
rastro que viaja por todas as cenas 3D).

## Arquitetura

Princípio: **DOM primeiro, WebGL aprimora** (`html.webgl-ok` marcado no cliente).
Sem WebGL/reduced-motion: fundos Ink sólidos, página 100% íntegra — nenhum
conteúdo essencial vive no canvas.

```
src/
├── app/page.tsx            # composição dos 11 atos + Experience (dynamic, ssr:false)
├── app/globals.css         # design system: tokens → nav → atos → espacial → responsivo
├── app/layout.tsx          # next/font: Bricolage, Hanken, JetBrains Mono
├── components/             # Nav, Hero, SaleJourney, StorefrontUniverse, AssistedCommerce,
│                           # ControlRoom, IntelligenceEngine, RelationshipLoop,
│                           # ScalePlatform, OnboardingJourney, Pricing, Closing
└── three/
    ├── experience.tsx      # Canvas R3F + guardas (GlBoundary, reduced-motion, lite)
    ├── use-webgl-cap.tsx   # detecta webgl2 e marca <html class=webgl-ok>
    ├── scene-observer.tsx  # ponte DOM→WebGL: scroll/pointer → store (sem re-render)
    ├── shared.ts           # store mutável + SceneKey + easing helpers
    ├── scenes.ts           # mesa de câmeras (CAM) + CAPTURES reais
    ├── commerce-signal.tsx # o SINAL: nó + rastro verde por cima de um path CatmullRom
    ├── rig.tsx             # câmera interpola pela soma ponderada dos pesos
    ├── ui-plane.tsx        # planos texturizados com capturas reais + opacidade por cena
    └── *-scene.tsx         # hero, sale, stores, room, insight, loop, scale, final
```

## Cenas (data-scene → cena 3D)

| data-scene | Ato | Cena |
| --- | --- | --- |
| hero | Promessa | vitrine + admin em profundidade + Signal |
| sale | Uma venda | Signal atravessa vídeos de PLP/carrinho/checkout |
| pix | Pagamento | Signal vira pulso (Pix confirmado) |
| pipeline | Operação | — (calma, DOM puro) |
| stores | Vitrines | 2 pistas contra-movendo com capturas reais |
| assisted | Venda assistida | Signal entra no pedido AS |
| room | Sala de controle | dashboard dominante + recortes em órbita |
| insight | Cada número | 72 sinais → 3 beacons |
| loop | Relacionamento | Signal em loop elíptico |
| scale | Escala | nós multiplicando |
| onboarding | Como começar | mundo sossega |
| planos | Planos | câmera recua |
| final | Resolução | Signal sobe e vira a marca |

## Capturas reais

`public/captures/` — snapshot e2e do admin (dashboard) + vitrine (apps/storefront-design,
PLP/PDP/carrinho/checkout rodando com o driver de mocks) + renders dos templates
(frontend-design/shop-templates). Regenerar módulos: rodar o app da vitrine na :3010 e
reaproveitar os scripts de captura em `scripts/` (Playwright, `--enable-unsafe-swiftshader`).

## Ferramentas

- `scripts/shoot-page.mjs` — contact sheet em 1440/1024/390 → `.design/reviews/`
- `scripts/probe-state.mjs` — pesos de cena por posição de scroll
- `scripts/probe-gl.mjs` — sanity do canvas

## LGPD/legal

Copy PT-BR apenas com verdades verificadas (`.design/PRODUCT_MAP.md`). Sem prova
social/cockpit/deep-link de WhatsApp API; deep-link wa.me declarado como tal.
