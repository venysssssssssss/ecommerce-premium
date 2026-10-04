'use client';

import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Color, InstancedMesh, Object3D, Vector3 } from 'three';
import { damp, store, GREEN, INK_SOFT } from './shared';
import { useSceneOpacity } from './ui-plane';

const N = 96;
const STAGES = 8; // loja → produto → carrinho → checkout → pagamento → pedido → estoque → cliente

/**
 * Cena "caos → fluxo": blocos de comércio dispersos convergem para um
 * pipeline ordenado conforme o scroll atravessa a seção de caos.
 */
export function FlowScene() {
  const ref = useSceneOpacity('flow');
  const mesh = useRef<InstancedMesh>(null);
  const dummy = useMemo(() => new Object3D(), []);
  const tRef = useRef(0);

  const { chaos, order } = useMemo(() => {
    const chaos: Vector3[] = [];
    const order: Vector3[] = [];
    for (let i = 0; i < N; i++) {
      const r = 2.6 + Math.random() * 1.8;
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(2 * Math.random() - 1);
      chaos.push(
        new Vector3(r * Math.sin(ph) * Math.cos(th), r * Math.cos(ph) * 0.62, r * Math.sin(ph) * Math.sin(th) * 0.7),
      );
      const stage = i % STAGES;
      order.push(
        new Vector3(
          -3.3 + (stage / (STAGES - 1)) * 6.6,
          ((Math.floor(i / STAGES) % 3) - 1) * 0.34,
          (Math.floor(i / (STAGES * 3)) % 2) * 0.5 - 0.25,
        ),
      );
    }
    return { chaos, order };
  }, []);

  const cInk = useMemo(() => new Color(INK_SOFT), []);
  const cLight = useMemo(() => new Color('#E5E5EA'), []); // visível no capítulo escuro
  const cGreen = useMemo(() => new Color(GREEN), []);
  const tmp = useMemo(() => new Color(), []);
  const tmpV = useMemo(() => new Vector3(), []);

  useFrame((_, dt) => {
    const m = mesh.current;
    if (!m) return;
    tRef.current = damp(tRef.current, store.flowT, 3.2, dt);
    const g = m.parent;
    if (g && !g.visible) return;
    const t = tRef.current;
    for (let i = 0; i < N; i++) {
      // delay por instância: propagação em onda
      const ti = Math.min(1, Math.max(0, (t - (i / N) * 0.35) / 0.65));
      const e = ti * ti * (3 - 2 * ti); // smoothstep
      tmpV.lerpVectors(chaos[i], order[i], e);
      dummy.position.copy(tmpV);
      const isLastStage = i % STAGES === STAGES - 1;
      const s = 0.09 + e * 0.03;
      dummy.scale.setScalar(isLastStage ? s * 1.25 : s);
      dummy.rotation.set(0, (1 - e) * (i % 7) + e * 0, 0);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
      tmp.lerpColors(cInk, isLastStage ? cGreen : cLight, isLastStage ? e : e * 0.85);
      m.setColorAt(i, tmp);
    }
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.rotation.y = Math.sin(t * Math.PI) * 0.14; // leve arco durante a viagem
  });

  return (
    <group ref={ref} position={[0, 0.1, -0.6]}>
      <instancedMesh ref={mesh} args={[undefined, undefined, N]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial roughness={0.5} transparent />
      </instancedMesh>
      {/* linha-base do pipeline aparece com a ordem */}
      <mesh position={[0, -0.62, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[7.4, 0.015]} />
        <meshBasicMaterial color={GREEN} transparent opacity={0.55} />
      </mesh>
    </group>
  );
}
