import type { SceneKey } from './shared';

/**
 * Mesa de câmera por cena. Rig interpola pela soma ponderada dos pesos.
 * A câmera viaja com a transação: vitrine (direita) → pipeline (esq) → sala →
 * padrão de inteligência → escala (recuo) → planos (calma) → resolução (subida).
 */
export const CAM: Record<SceneKey, { pos: [number, number, number]; look: [number, number, number] }> = {
  hero: { pos: [0, 0.15, 8.2], look: [0.6, 0.05, 0] },
  sale: { pos: [-1.4, 0.4, 7.6], look: [0.2, 0.1, 0] },
  pix: { pos: [-0.6, 0.3, 7.0], look: [0.35, 0.15, 0] },
  pipeline: { pos: [0, 0.5, 7.8], look: [0, 0.1, 0] },
  stores: { pos: [0, 0.05, 7.4], look: [0, -0.05, 0] },
  assisted: { pos: [0.8, 0.35, 6.9], look: [0.2, 0.15, 0] },
  room: { pos: [0.2, 0.15, 6.6], look: [0.4, 0.05, 0] },
  insight: { pos: [0, 0.35, 7.2], look: [0, 0.3, 0] },
  loop: { pos: [-0.3, 0.3, 7.0], look: [0.3, 0.2, 0] },
  scale: { pos: [0, 0.6, 8.6], look: [0, 0.1, 0] },
  onboarding: { pos: [0, 0.9, 9.8], look: [0, 0.2, 0] },
  planos: { pos: [0, 1.1, 11.2], look: [0, 0.25, 0] },
  final: { pos: [0, 0.15, 6.8], look: [0, 0.12, 0] },
};

export const CAPTURES = {
  admin: '/captures/admin-dashboard.jpg',
  hangar: '/captures/store-hangar.jpg',
  obra: '/captures/store-obra.jpg',
  bossa: '/captures/store-bossa.jpg',
  plp: '/captures/sf-plp.jpg',
  pdp: '/captures/sf-pdp.jpg',
} as const;
