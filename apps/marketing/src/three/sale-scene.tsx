'use client';

import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Color, Group, InstancedMesh, Object3D, Vector3 } from 'three';
import { damp, store, GREEN, INK_SOFT } from './shared';
import { CAPTURES } from './scenes';
import { CommerceSignal } from './commerce-signal';
import { UiPlane, useSceneOpacity } from './ui-plane';

const STAGES = 6; // vitrine → produto → carrinho → checkout → pix → pedido

/**
 * Ato 01/02: matrizes de criação da venda.
 * 6 checkpoint espaciais — o signal atravessa cada um à medida que o scroll
 * do At02 avança (store.saleT).
 */
export function SaleScene() {
  const ref = useSceneOpacity('sale', 1, 'pix');
  const group = useRef<Group>(null);
  const mesh = useRef<InstancedMesh>(null);
  const dummy = useMemo(() => new Object3D(), []);
  const tRef = useRef(0);

  const stages = useMemo(() => {
    const points: Vector3[] = [];
    for (let i = 0; i < STAGES; i++) {
      points.push(new Vector3(-4 + (i / (STAGES - 1)) * 8, 0.05, (i % 2) * 0.7 - 0.35));
    }
    return points;
  }, []);

  const cInk = useMemo(() => new Color(INK_SOFT), []);
  const cGreen = useMemo(() => new Color(GREEN), []);
  const cLight = useMemo(() => new Color('#E5E5EA'), []);
  const tmp = useMemo(() => new Color(), []);

  useFrame((_, dt) => {
    const m = mesh.current;
    if (!m) return;
    tRef.current = damp(tRef.current, store.saleT, 3.4, dt);
    const g = m.parent;
    if (g && !g.visible) return;
    const t = tRef.current;
    for (let i = 0; i < STAGES; i++) {
      const ti = Math.min(1, Math.max(0, (t - (i / STAGES) * 0.5) / 0.5));
      const e = ti * ti * (3 - 2 * ti);
      const p = stages[i];
      dummy.position.copy(p);
      dummy.position.y += (1 - e) * (0.5 + (i % 3) * 0.34);
      const s = 0.09 + e * 0.04;
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
      const isCheckpoint = i === STAGES - 1;
      tmp.lerpColors(cInk, isCheckpoint ? cGreen : cLight, isCheckpoint ? e : e * 0.8);
      m.setColorAt(i, tmp);
    }
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  });

  return (
    <group ref={ref}>
      {/* vitrine à frente, checkout atrás — a venda atravessa ainda no ato */}
      <UiPlane url={CAPTURES.pdp} size={[2.1, 1.46]} position={[-2.2, -0.05, 0.4]} rotation={[0, 0.2, 0]} />
      <UiPlane url={CAPTURES.admin} size={[1.9, 1.07]} position={[2.3, 0.7, -2.2]} rotation={[0, -0.24, 0]} />
      <instancedMesh ref={mesh} args={[undefined, undefined, STAGES]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial roughness={0.5} transparent />
      </instancedMesh>
      <CommerceSignal
        scene="sale"
        intensity={0.95}
        path={[-2.2, -0.05, 0.35, -0.8, 0.2, 0.1, 0.8, 0.3, -0.2, 1.6, 0.55, -1.0, 2.3, 0.75, -2.0].map(
          (_, i, arr) => [arr[i], arr[i + 1], arr[i + 2]] as [number, number, number],
        ).filter((_, i) => i % 3 === 0)}
      />
      {/* base verde sutil sob o fluxo de transações */}
      <mesh position={[0, -0.72, -0.4]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[8.6, 0.02]} />
        <meshBasicMaterial color={GREEN} transparent opacity={0.4} />
      </mesh>
      <group ref={group} />
    </group>
  );
}
