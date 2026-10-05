'use client';

import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Group, InstancedMesh, Object3D, Vector3 } from 'three';
import { damp, store, INK } from './shared';
import { LogoMark3D } from './logo-mark-3d';
import { CommerceSignal } from './commerce-signal';
import { useSceneOpacity } from './ui-plane';

/**
 * Ato final: durante Planos o mundo acalma (marca pequena ao longe);
 * na resolução, o anel de sinais recompõe a marca — toda a venda de
 * cima a baixo agora converge para um único caminho para cima.
 */
export function FinalScene() {
  const ref = useSceneOpacity('planos', 1, 'final');
  const fin = useRef<Group>(null);
  const ring = useRef<InstancedMesh>(null);
  const dummy = useMemo(() => new Object3D(), []);
  const fRef = useRef(0);

  const ringPts = useMemo(
    () =>
      Array.from({ length: 10 }, (_, i) => {
        const a = (i / 10) * Math.PI * 2;
        return new Vector3(Math.cos(a) * 1.9, Math.sin(a) * 1.9, Math.sin(a * 2) * 0.3);
      }),
    [],
  );
  const scatter = useMemo(
    () => ringPts.map(() => new Vector3(Math.random() * 8 - 4, Math.random() * 5 - 2.5, -2 - Math.random() * 2)),
    [ringPts],
  );
  const tmp = useMemo(() => new Vector3(), []);

  useFrame(({ clock }, dt) => {
    fRef.current = damp(fRef.current, store.w.final, 3, dt);
    const t = fRef.current;
    const m = ring.current;
    if (m && m.parent?.parent?.visible) {
      for (let i = 0; i < ringPts.length; i++) {
        tmp.lerpVectors(scatter[i], ringPts[i], t);
        dummy.position.copy(tmp);
        dummy.scale.setScalar(0.05 + t * 0.02);
        dummy.updateMatrix();
        m.setMatrixAt(i, dummy.matrix);
      }
      m.instanceMatrix.needsUpdate = true;
    }
    const g = fin.current;
    if (g) {
      g.rotation.y = clock.elapsedTime * 0.08;
      g.position.y = damp(g.position.y, -0.1 + t * 0.25 + Math.sin(clock.elapsedTime * 0.6) * 0.05, 4, dt);
    }
  });

  return (
    <group ref={ref}>
      <group ref={fin} position={[0, -0.1, -0.6]}>
        <LogoMark3D scale={1.35} />
        <instancedMesh ref={ring} args={[undefined, undefined, 10]} frustumCulled={false}>
          <sphereGeometry args={[1, 8, 8]} />
          <meshBasicMaterial color={INK} transparent opacity={0.8} />
        </instancedMesh>
      </group>
      <CommerceSignal
        scene="final"
        intensity={0.9}
        path={[
          [0, -2.2, -0.4],
          [0, -0.8, -0.2],
          [0, 1.1, -0.5],
        ]}
      />
    </group>
  );
}
