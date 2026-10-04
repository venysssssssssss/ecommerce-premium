// Estado mutável compartilhado DOM→WebGL. Nunca passa por setState:
// o observer escreve aqui, os useFrame leem e interpolam.
export type SceneKey = 'hero' | 'flow' | 'insight' | 'control' | 'stores' | 'calm' | 'final';

export const store = {
  w: { hero: 1, flow: 0, insight: 0, control: 0, stores: 0, calm: 0, final: 0 } as Record<
    SceneKey,
    number
  >,
  /** progresso local (0→1) da janela da seção de caos — morfologia do flow */
  flowT: 0,
  pointer: { x: 0, y: 0 }, // normalizado -1..1
  scrollV: 0, // velocidade de scroll suavizada (px/frame escala ~0..4)
};

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const damp = (a: number, b: number, lambda: number, dt: number) =>
  lerp(a, b, 1 - Math.exp(-lambda * dt));

export const GREEN = '#00E599';
export const GREEN_PRESS = '#00B87C';
export const INK = '#161619';
export const INK_SOFT = '#6E6E78';
