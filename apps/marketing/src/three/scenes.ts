import type { SceneKey } from './shared';

/** Mesa de câmera por cena. Rig interpola pela soma ponderada dos pesos. */
export const CAM: Record<SceneKey, { pos: [number, number, number]; look: [number, number, number] }> = {
  hero: { pos: [0, 0.1, 8.4], look: [0.5, 0, 0] },
  flow: { pos: [0, 0.55, 7.4], look: [0, 0.05, 0] },
  insight: { pos: [0, 0.3, 7.2], look: [0, 0.35, 0] },
  control: { pos: [0.3, 0.1, 6.4], look: [0.5, 0, 0] },
  stores: { pos: [0, 0.05, 7.6], look: [0, -0.05, 0] },
  calm: { pos: [0, 1.0, 11.0], look: [0, 0.2, 0] },
  final: { pos: [0, 0.0, 6.6], look: [0, 0.1, 0] },
};

export const CAPTURES = {
  admin: '/captures/admin-dashboard.png',
  hangar: '/captures/store-hangar.jpg',
  obra: '/captures/store-obra.jpg',
  bossa: '/captures/store-bossa.jpg',
  editorial: '/captures/store-editorial.jpg',
} as const;
