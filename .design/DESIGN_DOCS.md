# FastShopping — Brand / Web / UI / UX Design Documentation
Redesign "Da vitrine ao próximo passo" — SHIP 2026-10-05 · apps/marketing · revisão visual em `.design/reviews/`

Este documento consolida o sistema de design usado e implementado na landing pública,
com as decisões, regras e o relatório de qualidade. Fontes-sidecar: DESIGN_STATE.md (tese + QC),
PRODUCT_MAP.md (verdade verificada), SCENE_MAP.md (arquitetura espacial), REFERENCE_DNA.md (pesquisa).

---

## 1. BRAND SYSTEM

### 1.1 Posicionamento
- **Categoria**: Commerce Operating System — não "ecommerce SaaS", não "painel de BI".
- **Promessa pública**: "Da vitrine ao próximo passo."
- **Promessa interna (inteligência)**: "Cada número tem um próximo passo." — usada apenas no Ato da inteligência, nunca como headline geral (evita reduzir a plataforma a analytics).
- **Prova imediata no hero**: o sistema mostra os dois lados que ele conecta — a vitrine do cliente (primeiro plano) e a operação do lojista ao fundo.

### 1.2 Cores (fonte: `globals.css :root`)
| Token | Hex | Uso |
|---|---|---|
| --ink-950 | #0A0A0B | texto primário, capítulos escuros |
| --ink-700..100 | #2F2F35→#F1F1F4 | escala neutra para hierarquia |
| --paper | #FFFFFF | fundo primário (~70% da página) |
| --green-500 | #00E599 | **SINAL** — sinal vivo, ação, sucesso (≈5%) |
| --green-600/700 | #00B87C / #00875C | press / texto-verde (contraste AA) |
| --danger | #C0392B | urgência (insight "aguardando envio") |

**Regra verde**: verde = movimento (sinal/CTA/sucesso). Nunca background decorativo, nunca texto longo. Em capítulos escuros usa-se green-300 (#4CE5A0) para contraste.

### 1.3 Tipografia (next/font, self-hosted)
| Fonte | Papel | Aplicação |
|---|---|---|
| Bricolage Grotesque 500–800 | Display | H1 computed clamp(3.2rem→6.1rem), tracking -0.035em, line-height 0.98 |
| Hanken Grotesk 400–700 | Corpo | 16.5–17.5px, line-height 1.55–1.62, max-width 65ch |
| JetBrains Mono 400–600 | Dados/eyebrow | labels, códigos de pedido, valores, captions |

- Ênfase dentro do H1: **mesma família, cor verde + sublinha de tinta** (`.sig`), sem itálico, sem serifa importada.
- All display é romano (anti-slop gate: sem H1 itálico).

### 1.4 Logo
- 3 barras ascendentes, skewX −13°, terceira barra verde (`packages/ui/src/brand/Logo.tsx`).
- `currentColor` nas barras de tinta → logo legível em footer escuro via `style={{color:'#fff'}}`.
- Favicon oficial em `layout.tsx` (FastShoppingBrand.favicon).

### 1.5 Voz (PT-BR)
- Curta, operacional, de vendedor: "Venda. Entenda. Aja."
- Verbos primeiro; hipérbole banida (revolucionário/mágico/poderoso/omnichannel).
- Números EXCLUSIVAMENTE do código: planos de `apps/api/src/domain/plans.py`; insights de `growth.py`/`dashboard.py`; templates de `message_templates.py`. Nada inventado.

---

## 2. WEB ARCHITECTURE

### 2.1 Stack
- Next.js 14 App Router, Página 100% estática (First Load 339 kB, página 241 kB).
- Sem lib de animação externa — motion 100% CSS (view-timeline @supports) + R3F para o mundo.
- `three` + `@react-three/drei` já presentes no workspace (zero dep nova).

### 2.2 Modelo de análise/interpolação
```
DOM [data-scene] —SceneObserver→ store mutável (sem setState) —motion─→ Canvas
```
- `scene-observer.tsx`: rAF-throttled, passive; mede dist. centro-seção↔centro-viewport → peso 0..1.
- `rig.tsx`: câmera = soma ponderada das mesas `CAM` (scenes.ts) + parallax de ponteiro (0.28/0.18).
- `ui-plane.tsx`: `useSceneOpacity` dampa opacidade do grupo inteiro por cena; grupos viram `visible=false` < 1.5%.

### 2.3 Commerce Signal (`commerce-signal.tsx`)
- Nó + rastro (#00E599, AdditiveBlending) sobre `CatmullRomCurve3` por cena.
- Cada cena passa um `path` diferente → o mesmo ente muda de PAPEL: pulso (Pix) → trilha (venda) → arco (sala) → convergência (insight) → loop elíptico (relacionamento) → ascensão (final: vira o acento do logo).
- Intensidade por cena (0.7–1.0) para hierarquia de luz.

### 2.4 Degradação (gate de qualidade)
| Estado | Comportamento | Validado? |
|---|---|---|
| Full GPU | mundo completo, 13 cenas | estrutura nil — revisão fina em GPU local pendente |
| Lite ≤767px | canvas sem pistas móveis/painéis orbitais, DOM-first | ✓ |
| Sem WebGL | `html.webgl-ok` ausente → fundos sólidos, página 100% íntegra | ✓ 0 pageerror |
| Reduced-motion | canvas display:none + anims colapsadas a estados finais | ✓ |

- Fundos Ink dos capítulos escuros são **incondicionais** (as classes webgl-ok só adicionam translucidez) — erro inicial (bg só no media) corrigido.

### 2.5 Pipeline de capturas reais (`public/captures/`)
| Arquivo | Origem |
|---|---|
| admin-dashboard.jpg (148K, q4) | snapshot e2e Playwright do admin (10-visual-regression) + crop do aviso de e-mail (-2.0% do width, produto real, não fabricação) |
| sf-plp/sf-pdp/sf-cart/sf-checkout.jpg | apps/storefront-design (:3010) rodando com o driver de mocks — LGPD consent setado antes do screenshot |
| store-hangar/obra/bossa.jpg | renders Playwright dos templates reais (frontend-design/shop-templates) |
- Total de imagens ~950K; PNG pesado convertido para JPEG q4 (ffmpeg).

### 2.6 Scripts (`apps/marketing/scripts/`)
- `shoot-page.mjs` — contact sheet 3 viewports (1440×1000, 1024×1366, 390×844) → `.design/reviews/`.
- `probe-state.mjs` — pesos de cena por posição de scroll.
- `probe-gl.mjs` — sanity do canvas.

---

## 3. UI SYSTEM

### 3.1 Inventário de componentes (todos CSS puro, sem lib)
- **Nav**: `mnav` (68px, logo + 5 âncoras + Entrar + CTA primary) · sheet mobile com stagger 35ms.
- **Botões**: `.btn-primary` (verde, shadow tinted), `.btn-ghost` (borda ink-300), `.btn-on-ink` (ghost legível no escuro — correção do bug do "Entrar" invisível).
- **Eyebrow**: `.mono` label com dot verde; máx. 1 por seção (aplicado por seção importante).
- **Chips**: eventos reais do produto ("Pedido #TC-2026-000218 pago · R$ 4.418").
- **Proof frame**: `.proof`/`.room-main`/`.uni-card` — borda 1px, sombra longa tinted, cantos 12px+.
- **Pipe**: `.pipe-node` com setas CSS (border rotate 45°) + nodo-signal com barra verde.
- **WA bubble**: mensagem real do sistema (deep-link, valores reais do carrinho).
- **Planos**: card com flag RECOMENDADO, "para quem é" acima dos limites.
- **Legibility**: focus-visible global (green-700/300 conforme fundo), outline offset 2px.

### 3.2 Capítulos escuros
- `.sale` (venda), `.pix`, `.loop`, `.closing`: Ink-950 + radial verde sutil (≤12% alpha).
- Texto branco; verde em accents; proofs mantêm cards próprios para leitura.

### 3.3 Regras anti-repetição (aplicadas)
- 11 atos: nenhum layout family repetido 2× seguidos (split→grid 3→lane→flow vertical→dominante central→2-col→lista→diagrama→steps→planos→manifesto centrado).
- Marquee usado: 0. gradientes-chamativo: 0 (apenas radiais Ink nos capítulos + sombras tinted).

---

## 4. UX FLOW (objetivo → objeção respondida)

| Ato | Seção | Objeção do comprador | CTA / prova | STATUS |
|---|---|---|---|---|
| 00 | Hero | "O que é isso?" | vitrine real em primeiro plano | IMPL |
| 01 | SaleJourney A | "Cobre minha venda?" | PLP/PDP/cart capturas reais | IMPL |
| 02 | Pix (Ato 02-B) | "Recebo como Brasil paga?" | copia-e-cola + wa.me real | IMPL |
| 03 | StorefrontUniverse | "Minha loja parecerá diferente?" | 3 templates reais | IMPL |
| 04 | AssistedCommerce | "Vende como eu vendo?" | wa.me deep-link + reserva 30min | IMPL |
| 05 | ControlRoom | "Rodar tudo aqui?" | dashboard e2e real + recortes | IMPL |
| 06 | IntelligenceEngine | "Vai me ajudar a decidir?" | 3 insights verbatim | IMPL |
| 07 | RelationshipLoop | "Recupera/retém?" | 7 templates verbatim | IMPL |
| 08 | ScalePlatform | "Sobrevive ao crescimento?" | módulos reais | IMPL |
| 09 | OnboardingJourney | "Dá pra começar?" | 5 passos reais (e2e) | IMPL |
| 10 | Pricing | "Qual plano?" | plans.py exato + trial 20d | IMPL |
| 11 | Closing | "O que faço agora?" | CTA única + Entrar | IMPL |

- **CTA único de conversão**: "Testar grátis por 20 dias" (hero, nav, final). Sem IA duplicada de signup.
- Trial correto: 20 dias, cai no plano Growth (`plans.py`).
- Sem prova social inventada; plataforma prova por demonstração (verifiable UI).

### 4.1 Anti-slop checklist (Hallmark gates passados)
- Honestidade de números: ✓ (nenhum % "conversão X%" claim; conversão real é status-based e não usada como prova)
- Sem chrome re-drawn (sem barra de browser falsa; imagens em <figure> wrappers) ✓
- Sem depoimentos/logos fake ✓
- Mobile: `overflow-x == 0` em 360/375/414/640/768/390/1024/1440 ✓
- Botões 1-linha (max-height check) ✓
- Contraste AA verificado (green-300 sobre ink; ink sobre paper; ver `globals.css`) ✓
- Eyebrow ≤1/3 seções ✓ (contagem: hero, sala, sale-check, insights — dentro do cap)
- Single-or-PICTURES rules: câmera segue transação única (sem "motion-design demo") ✓

### 4.2 Visual QA — defeitos encontrados e corrigidos (loop verificado)
1. Bg escuro só no media webgl (ato sale/pix/loop/closing branco no mobile) → corrigido: bg incondicional.
2. Botão "Entrar" no closing invisível no Ink → `.btn-on-ink` corrigido.
3. Footer branco sem 3D → bg ink incondicional + `--text: #fff` para o logo.
4. Padding vertical do hero zerado ≤720px (colisão `.wrap` no 720) → base `.wrap` agora padding-inline apenas.
5. Hero esticando em tablet (flex-stretch distribuindo espaço) → `min-height:0; padding-bottom` no ≤1060.
6. LGPD banner dentro das capturas → recaptura com consent setado.
7. Aviso de e-mail não verificado no admin → crop de -2.0-2.05% (produto real).
8. Chip do hero com dados incoerentes (R$ 189) → dados reais do checkout (TC-2026-000218, R$ 4.418).
9. Mobile `hero-stage` flex-direction (imagem+meta empilham) ✓.
10. Overflow 390 → corrigido (ox=0).

### 4.3 O que permanece pendente (não bloqueia)
- Revisão estética fina do WebGL em GPU (o sandbox não cria contexto GL).
- Atestado de uso em tela de viewport real.

### 4.4 Contestação de claims
| Claim na página | Verdade verificável |
| --- | --- |
| "Testar grátis por 20 dias" | `TRIAL_DAYS=20` cai no Growth (`plans.py`) |
| Planos 89/249/599 | `DEFAULT_PLAN_DEFINITIONS` |
| "estoque parado — criar promoção Pix" | `growth.py:154-156` verbatim |
| "Curva ABC: proteger campeão" | `dashboard.py:404-407` verbatim |
| Reserva 30min no assistido | `assisted_sales.py` (StockReservation TTL) |
| wa.me deep-link | `shared_carts.py:115-156` (não WhatsApp API) |
| 7 templates de mensagem | `message_templates.py` (nomes verbatim) |
| 5 passos do onboarding | e2e 07-onboarding |
