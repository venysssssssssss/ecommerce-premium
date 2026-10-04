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
> todos os `/_next/static/*` em 404 (página "sem CSS"). Cura: matar o dev, `rm -rf .next`, subir de novo.

## Arquitetura

Princípio: **DOM primeiro, WebGL aprimora**. Toda a informação do produto vive no DOM/CSS;
o 3D é decorativo e pode sumir sem quebrar nada.

```
src/
├── app/page.tsx            # composição da landing + Experience (dynamic, ssr:false)
├── app/globals.css         # design system completo (tokens → seções)
├── app/layout.tsx          # next/font: Bricolage, Hanken, JetBrains Mono
├── components/             # Nav, Hero, Chaos, Insights, Infra, Themes, Pricing, Closing
└── three/
    ├── experience.tsx      # Canvas R3F persistente + guardas (WebGL, reduced-motion, lite)
    ├── scene-observer.tsx  # ponte DOM→WebGL: scroll/pointer → store (sem re-render)
    ├── scenes.ts           # mesa de câmeras (CAM) + URLs das capturas (CAPTURES)
    ├── rig.tsx             # interpola câmera pela soma ponderada dos pesos de cena
    ├── shared.ts           # store mutável (pesos, ponteiro, scrollV) + clamp01
    └── *-scene.tsx         # Hero, Flow, Insight, Control, Stores, Final
```

### Máquina de cenas por scroll

- `SceneObserver` mede cada `[data-scene]` no `scroll`/`resize` (rAF-throttled, passive) e
  escreve **pesos de cena** (0–1, por distância do centro da seção ao centro da viewport)
  num store mutável — zero re-render do React.
- O `Rig` lê o store a cada frame e interpola posição/olhar da câmera usando a tabela
  `CAM` (`scenes.ts`), somada aos pesos. A velocidade do scroll alimenta efeitos.

| Cena | Seção | Câmera (pos → look) |
| --- | --- | --- |
| `hero` | Hero — "Cada número tem um próximo passo" | `[0, 0.1, 8.4]` |
| `flow` | O Problema — "Operar e-commerce é ruído" | `[0, 0.55, 7.4]` |
| `insight` | Insights automáticos | `[0, 0.3, 7.2]` |
| `control` | A Plataforma — três camadas | `[0.3, 0.1, 6.4]` |
| `stores` | Vitrines — 3 temas reais | `[0, 0.05, 7.6]` |
| `calm` | Planos | `[0, 1.0, 11.0]` (plano alto) |
| `final` | Closing — "Pronto para decidir?" | `[0, 0.0, 6.6]` |

### Guardas e fallbacks (todos no `experience.tsx`)

- **Sem WebGL2 ou erro de contexto** → `GlBoundary` (error boundary) remove o canvas;
  a página segue 100% íntegra com DOM/CSS.
- **`prefers-reduced-motion: reduce`** → WebGL nem monta (página estática e íntegra).
- **Mobile (`max-width: 767px`)** → cenas `hero` e `stores` rodam em modo `lite`.
- Canvas com `aria-hidden` + `pointerEvents: none` — não rouba foco nem interação.

### Texturas reais

`CAPTURES` (`scenes.ts`) aponta para `public/captures/` (dashboard admin + 3 lojas),
pré-carregados com `useTexture.preload`. Gerados por `scripts/capture-textures.mjs`.

## Design system (`globals.css`)

Brand Book v1.0 — **monocromático light + Signal Green**:

- **Tokens**: escala `--ink-*` (950→50), `--green-*` (Signal Green), `--danger`,
  `--paper`, `--radius: 18px`, `--wrap: 1120px`, eases (`--ease-out`, `--ease-soft`).
- **Tipografia** (via `next/font` em `layout.tsx`): Bricolage Grotesque (display),
  Hanken Grotesk (corpo), JetBrains Mono (código/labels).
- **Movimento 100% CSS**: reveal no load, linha do gráfico desenhando, chips flutuando,
  ruído do caos, reveal on-scroll progressivo com `animation-timeline: view()`
  (com fallback estático onde não suportado).
- **Temas das vitrines**: Hangar (eletrônicos · dark tech), Obra (construção · concreto
  quente), Bossa (beleza · editorial creme) — paletas e fontes vindas de
  `packages/ui/src/themes/presets.ts`, logo de `packages/ui/src/brand/Logo.tsx`.

## Debug

`http://localhost:3020/?debug3d` expõe `window.__fs` (store de pesos/scroll) para
inspeção no console.

## Prints (toda a landing)

Capturados em 1440×900 com WebGL (Playwright + SwiftShader) em `docs/prints/`:

| Print | Conteúdo |
| --- | --- |
| `00-fullpage.png` | Página inteira, topo ao footer |
| `01-hero.png` | Hero + chips flutuantes + grid |
| `02-problema.png` | O Problema (caos) |
| `03-insight.png` | Insights automáticos |
| `04-plataforma.png` | A Plataforma (3 camadas) |
| `05-vitrines.png` | Vitrines — temas reais |
| `06-tema-hangar.png` | Tema Hangar (eletrônicos) |
| `07-tema-obra.png` | Tema Obra (construção) |
| `08-tema-bossa.png` | Tema Bossa (beleza) |
| `09-planos.png` | Planos |
| `10-closing.png` | Closing |
| `11-footer-final.png` | Footer |

Regenerar: `node /tmp/opencode/landing-prints.mjs` (dev server na 3020 precisa estar de pé).
