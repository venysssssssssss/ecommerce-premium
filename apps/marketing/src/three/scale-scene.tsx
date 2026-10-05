'use client';

import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Color, InstancedMesh, Object3D, Vector3 } from 'three';
import { damp, store, GREEN, INK_SOFT } from './shared';
import { useSceneOpacity } from './ui-plane';

const N = 24;

/** Ato 08 Escala: sinal se divide em 24 nós ordenados (lojas/usuários/módulos). */
export function ScaleScene() {
  const ref = useSceneOpacity('scale', 0.7);
  const mesh = useRef<InstancedMesh>(null);
  const dummy = useMemo(() => new Object3D(), []);
  const tRef = useRef(0);

  const nodes = useMemo(
    () =>
      Array.from({ length: N }, (_, i) => {
        const row = Math.floor(i / 6);
        const col = i % 6;
        return new Vector3(-3.4 + col * 1.36, (row - 1.5) * 0.55 + 0.8, -1.6 + (i % 2) * 0.5);
      }),
    [],
  );

  const cInk = useMemo(() => new Color(INK_SOFT), []);
  const cGreen = useMemo(() => new Color(GREEN), []);
  const tmp = useMemo(() => new Color(), []);

  useFrame(({ clock }, dt) => {
    tRef.current = damp(tRef.current, store.w.scale, 3, dt);
    const m = mesh.current;
    if (!m || !m.parent?.visible) return;
    const t = tRef.current;
    for (let i = 0; i < N; i++) {
      const e = t;
      const p = nodes[i];
      dummy.position.copy(p);
      dummy.position.y += Math.sin(clock.elapsedTime * 0.6 + i) * 0.04 * (1 - e) + 0.06 * (i % 7 === 0 ? Math.sin(clock.elapsedTime) : 0);
      dummy.scale.setScalar(0.045 + e * 0.02);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
      tmp.lerpColors(cInk, i % 7 === 0 ? cGreen : cInk, e * 0.9);
      m.setColorAt(i, tmp);
    }
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  });

  return (
    <group ref={ref}>
      <instancedMesh ref={mesh} args={[undefined, undefined, N]} frustumCulled={false}>
        <sphereGeometry args={[1, 8, 8]} />
        <meshBasicMaterial color={INK_SOFT} transparent />
      </instancedMesh>
    </group>
  );
}
