'use client';

import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Object3D, Group } from 'three';
import { damp, store, GREEN, INK_SOFT } from './shared';
import { CAPTURES } from './scenes';
import { LogoMark3D } from './logo-mark-3d';
import { UiPlane, useSceneOpacity } from './ui-plane';

/** Painéis de UI real orbitando em profundidade atrás do cluster do hero. */
function OrbitPlanes() {
  const items = useMemo(
    () => [
      { url: CAPTURES.admin, pos: [2.7, 0.62, -1.7], size: [2.5, 1.42], ry: -0.22, sp: 0.9 },
      { url: CAPTURES.hangar, pos: [3.65, -0.55, -2.6], size: [1.9, 1.19], ry: -0.38, sp: 1.3 },
      { url: CAPTURES.editorial, pos: [1.55, -1.12, -2.1], size: [1.7, 1.06], ry: 0.1, sp: 1.1 },
      { url: CAPTURES.obra, pos: [4.05, 1.35, -3.2], size: [1.6, 1.0], ry: -0.5, sp: 0.7 },
    ],
    [],
  );
  const group = useRef<Group>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    group.current?.children.forEach((c, i) => {
      c.position.y = items[i].pos[1] + Math.sin(t * 0.4 * items[i].sp + i * 1.7) * 0.09;
    });
  });
  return (
    <group ref={group}>
      {items.map((p, i) => (
        <UiPlane
          key={i}
          url={p.url}
          size={p.size as [number, number]}
          position={p.pos as [number, number, number]}
          rotation={[0, p.ry, 0]}
        />
      ))}
    </group>
  );
}

/** Poeira de sinal: caixas minúsculas fluindo em +x, algumas verdes. */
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
        green: i % 5 === 0,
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
      <meshBasicMaterial color={INK_SOFT} transparent opacity={0.5} />
    </instancedMesh>
  );
}

export function HeroScene({ lite }: { lite: boolean }) {
  const ref = useSceneOpacity('hero');
  const magnetic = useRef<Group>(null);
  useFrame((_, dt) => {
    const g = magnetic.current;
    if (!g) return;
    // magnético suave: o cluster "nota" o ponteiro sem balançar o produto
    g.position.x = damp(g.position.x, store.pointer.x * 0.22, 3.5, dt);
    g.position.y = damp(g.position.y, store.pointer.y * 0.14, 3.5, dt);
    g.rotation.y = damp(g.rotation.y, store.pointer.x * 0.06, 3, dt);
  });
  return (
    <group ref={ref} position={lite ? [-1.55, -0.55, -0.9] : [0, 0, 0]}>
      <group ref={magnetic} position={[2.45, 0.18, 0]}>
        <LogoMark3D scale={lite ? 1.6 : 2.3} />
      </group>
      {!lite && <OrbitPlanes />}
      <SignalField count={lite ? 60 : 140} />
      {/* acento verde: linha de horizonte sutil atrás do cluster */}
      <mesh position={[2.4, -1.55, -2.4]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[9, 0.02]} />
        <meshBasicMaterial color={GREEN} transparent opacity={0.35} />
      </mesh>
    </group>
  );
}
