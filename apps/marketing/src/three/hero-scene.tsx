'use client';

import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Object3D, Group } from 'three';
import { damp, store, GREEN, INK_SOFT } from './shared';
import { CAPTURES } from './scenes';
import { CommerceSignal } from './commerce-signal';
import { UiPlane, useSceneOpacity } from './ui-plane';

/** Vitrine em primeiro plano: a experiencia do cliente começa aqui. */
function StoreForeground({ lite }: { lite: boolean }) {
  return (
    <UiPlane url={CAPTURES.pdp} size={lite ? [2.3, 1.6] : [2.7, 1.87]} position={[-2.35, -0.2, 1.1]} rotation={[0, 0.34, 0]} />
  );
}

/** Admin difuso ao fundo: começa a "resolver" a partir do sinal. */
function AdminBackdrop() {
  const group = useRef<Group>(null);
  useFrame(({ clock }, dt) => {
    const g = group.current;
    if (!g || !g.parent?.visible) return;
    // pulsão sutil de aproximação (átomo do admin ao fundo)
    const t = Math.sin(clock.elapsedTime * 0.4) * 0.03;
    g.position.x = damp(g.position.x, 1.4 + t + store.pointer.x * 0.1, 3, dt);
  });
  return (
    <group ref={group}>
      <UiPlane url={CAPTURES.admin} size={[2.6, 1.46]} position={[1.4, 0.85, -3.2]} rotation={[0, -0.2, 0]} />
      <UiPlane url={CAPTURES.hangar} size={[1.5, 0.94]} position={[3.1, 0.2, -4.1]} rotation={[0, -0.32, 0]} />
      <UiPlane url={CAPTURES.bossa} size={[1.4, 0.88]} position={[2.6, -0.6, -3.6]} rotation={[0, -0.3, 0]} />
    </group>
  );
}

/** Poeira de sinal: fluxo discreto em +x (nada de "partículas mágicas"). */
function SignalField({ count }: { count: number }) {
  const ref = useRef<import('three').InstancedMesh>(null);
  const dummy = useMemo(() => new Object3D(), []);
  const seeds = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        x: Math.random() * 14 - 7,
        y: Math.random() * 6 - 3,
        z: Math.random() * -5 - 0.5,
        v: 0.25 + Math.random() * 0.5,
        green: i % 6 === 0,
        s: 0.02 + Math.random() * 0.035,
      })),
    [count],
  );
  useFrame((_, dt) => {
    const m = ref.current;
    if (!m || !m.parent?.visible) return;
    seeds.forEach((p, i) => {
      p.x += p.v * dt * (1 + store.scrollV * 0.35);
      if (p.x > 7) p.x = -7;
      dummy.position.set(p.x, p.y, p.z);
      dummy.scale.setScalar(p.s);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, count]} frustumCulled={false}>
      <boxGeometry args={[1, 1, 1]} />
      <meshBasicMaterial color={INK_SOFT} transparent opacity={0.45} />
    </instancedMesh>
  );
}

/**
 * Ato 10 (hero): vitrine à esquerda (cliente), FastShopping administração
 * ao fundo começando a resolver, e o Commerce Signal atravessando os dois.
 */
export function HeroScene({ lite }: { lite: boolean }) {
  const ref = useSceneOpacity('hero');
  const magnetic = useRef<Group>(null);
  useFrame((_, dt) => {
    const g = magnetic.current;
    if (!g) return;
    // magnético suave: a vitrine "olha" um pouco o cursor — mas com jeito
    g.rotation.y = damp(g.rotation.y, -0.05 + store.pointer.x * 0.05, 3.2, dt);
  });
  return (
    <group ref={ref} position={[0, 0.05, 0]}>
      <group ref={magnetic}>
        {!lite && <StoreForeground lite={false} />}
        {lite && <StoreForeground lite />}
      </group>
      {!lite && <AdminBackdrop />}
      <SignalField count={lite ? 60 : 140} />
      {/* o sinal de venda visível atravessando a vitrine e indo para o admin */}
      <CommerceSignal
        scene="hero"
        intensity={1}
        path={[
          [-2.35, -0.2, 1.0],
          [-0.7, 0.3, 0.2],
          [1.4, 0.8, -3.0],
          [2.4, 0.95, -4.0],
        ]}
      />
    </group>
  );
}
