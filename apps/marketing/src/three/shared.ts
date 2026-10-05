// Estado mutável compartilhado DOM→WebGL. Nunca passa por setState:
// o observer escreve aqui, os useFrame leem e interpolam.
export type SceneKey =
  | 'hero'
  | 'sale'
  | 'pix'
  | 'pipeline'
  | 'stores'
  | 'assisted'
  | 'room'
  | 'insight'
  | 'loop'
  | 'scale'
  | 'onboarding'
  | 'planos'
  | 'final';

export const SCENE_KEYS: SceneKey[] = [
  'hero',
  'sale',
  'pix',
  'pipeline',
  'stores',
  'assisted',
  'room',
  'insight',
  'loop',
  'scale',
  'onboarding',
  'planos',
  'final',
];

export const store = {
  w: Object.fromEntries(SCENE_KEYS.map((k) => [k, k === 'hero' ? 1 : 0])) as Record<SceneKey, number>,
  /** progresso local (0→1) do ato da venda — morfologia do signal */
  saleT: 0,
  pointer: { x: 0, y: 0 }, // normalizado -1..1
  scrollV: 0, // velocidade de scroll suavizada
};

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const damp = (a: number, b: number, lambda: number, dt: number) =>
  lerp(a, b, 1 - Math.exp(-lambda * dt));

export const GREEN = '#00E599';
export const GREEN_PRESS = '#00B87C';
export const INK = '#161619';
export const INK_SOFT = '#6E6E78';
