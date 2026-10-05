# Scene Map — "Da vitrine ao próximo passo" (transação como coluna) — SHIP

Arquitetura: 1 Canvas persistente (`#fs-canvas`, z-0, pointer-events none, aria-hidden) + 8 cenas 3D
com pesos de scroll ([data-scene] → `store.w`). DOM = semântica/prova; Canvas = continuidade.
WebGL = aprimoramento: `html.webgl-ok` adicionado pelo cliente; sem contexto → mundo não
remonta e a página segueCOMPLETE (nenhuma cena 3D carrega conteúdo essencial).

## THE COMMERCE SIGNAL (protagonista único)
`three/commerce-signal.tsx`: nó + rastro verde #00E599 (AdditiveBlending) sobre CatmullRom per cena.
Cada cena passa um `path` — a MESMA entidade muda de papel:
ponto (hero) → trilha vazando (sale) → arco na sala → converge insight (3 beacons) →
retorno (loop elíptico) → ascende e vira a marca (final).
Regras: verde só o sinal; nunca outoinho de decor; sem partículas mágicas.

| data-scene | Ato DOM | PRODUTO TRUTH | Objeção respondida | DOM proof | 3D | MOBILE FALLBACK |
|---|---|---|---|---|---|---|
| `hero` | Hero "Da vitrine ao próximo passo." | onboarding real, trial 20d | "O que é isso?" | H1 monumental + sub + 2 CTAs + vitrine real (sf-pdp) + chips | vitrine foreground + admin difuso + signal atravessa | DOM-only, sem chips, img full |
| `sale` | "Siga uma venda... do clique ao Pix" | PLP/PDP/cart reais, checkout | "Cobre minha venda?" | 3 steps com capturas reais | signal atravessa 3 step-cards em profundidade | empilhado |
| `pix` | "Pix confirmado" + wa.me | Pix copia-e-cola, AS- order, wa.me deep-link | "Recebo como Brasil paga?" | pix-steps + wa-bubble (mensagem real) | signal colapsa no pulse | empilhado |
| `pipeline` | "O pedido entra na operação" | fluxo real pedido→estoque→cliente→kanban→dashboard | "E depois?" | 5 pipe-nodes | tranquilo (sem 3D) | lista vertical |
| `stores` | Ato 3 Vitrines | 3 templates reais Hangar/Obra/Bossa | "Vitrinhas iguais?" | uni-lane capturas | lanes contra-movo com captures reais (canvas) | DOM cards empilhados |
| `assisted` | Ato 4 Venda assistida | assistida V1: reserva→Pix→wa.me→fila | "Vende no WhatsApp?" | flow 6 passos + wa-bubble | signal entra no pedido (desktop) | lista + bubble |
| `room` | Ato 5 Sala de controle | dashboard real (e2e snapshot) | "Rodar tudo aqui?" | painel dominante + 2 recortes flutuantes | orbit + signal entra | painel único |
| `insight` | Ato 6 Cada número | 3 mensagens verbatim growth.py | "Ajuda a decidir?" | density + 3 num-actions | 72 sinais → 3 beacons | estático |
| `loop` | Ato 7 Relacionamento | 7 templates verbatim | "Recupera/retém?" | 7 loop-items | signal em loop elíptico | estático |
| `scale` | Ato 8 Escala | stores/RBAC/audit/API reais | "Sobrevive?" | diagrama 5 rows | nós multiplicando | lista |
| `onboarding` | Ato 9 Onboarding | 5 passos reais (e2e 07) | "Dá pra começar?" | onto-steps | mundo sossega | vertical |
| `planos` | Ato 10 Planos | plans.py exato | "Qual plano?" | 3 planos + trial Growth | câmera recua | empilha |
| `final` | Ato 11 Venda. Entenda. Aja. | CTA fechamento | "O que faço agora?" | palavra monumental | signal sobe e vira marca | estático |

Reduced-motion: canvas display:none; fundo Ink sólido; animação collapse a final state.
Mobile ≤767: canvas `lite` – sem zoom/pistas móveis + menos itens; DOM-first storytelling.
Verificação: `scripts/probe-state.mjs` (pesos por scroll), `scripts/shoot-page.mjs` (contact-sheet 3 viewports em .design/reviews).
Sem WebGL: fundo Ink sólido nos atos escuros + atos "calma" papel; nada some (validado).
