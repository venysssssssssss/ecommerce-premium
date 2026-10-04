# Scene Map — Experiência 3D da landing

Um Canvas fixo (`#fs-canvas`, z-0, pointer-events:none, aria-hidden) atrás do DOM.
`scene-observer.tsx` mede `[data-scene]` no scroll → pesos 0..1 no `store` (mutável, sem re-render).
`rig.tsx` interpola câmera pela soma ponderada de `scenes.ts/CAM`. Cada cena lê seu peso via `useSceneOpacity`.

| data-scene | Seção DOM | Cena 3D | Tese |
|---|---|---|---|
| hero | `.hero` | Marca FS 3D (barras extrudadas, skew -13°) magnética + painéis reais (admin dashboard e2e + Hangar/Obra/Editorial) em profundidade + poeira de sinal | sistema fragmentado em profundidade, marca como âncora |
| flow | `#como` (caos, fundo ink 82%) | 96 blocos instanciados: esfera caótica → pipeline de 8 estágios (loja→pedido→cliente), último estágio verde | ruído vira ordem; drive = flowT do scroll local |
| insight | `#insights` | 72 sinais convergem para 3 beacons verdes pulsantes | dado → 3 ações reais do admin |
| control | `#plataforma` | Dashboard real central + 4 painéis-recorte da mesma captura em órbita + linhas verdes | Admin = sala de controle |
| stores | `#vitrines` | 2 pistas contra-movendo com captures reais dos temas | uma plataforma, marcas distintas |
| calm | `#planos` | câmera recua, marca pequena ao longe | clareza na decisão de preço |
| final | `.closing` (ink 86%) | anel de sinais recompõe a marca | fragmentado → um sistema |

Texturas reais em `public/captures/` (admin e2e snapshot + renders headless dos templates). Regenerar: `node scripts/capture-textures.mjs`.

Reduced-motion: Canvas não monta; CSS restaura fundos sólidos. Sem WebGL: boundary + guard webgl2 → página DOM íntegra (validado: zero pageerror).
Mobile (≤767px): lite = sem orbit planes, 1 pista de vitrines, poeira 60, cluster recentrado.

Verificação: `scripts/probe-state.mjs` (pesos por scroll), `scripts/shoot-page.mjs` (contact sheet em .design/reviews).
