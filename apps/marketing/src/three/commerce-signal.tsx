'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, BufferGeometry, CatmullRomCurve3, Color, Group, Vector3 } from 'three';
import { damp, store, GREEN, type SceneKey } from './shared';

/**
 * COMMERCE SIGNAL — o protagonista único da experiência.
 * Um nó luminoso verde (AdditiveBlending) que viaja sobre uma curva;
 * cada cena o chama com um caminho e um papel. Cor/estado idênticos sempre:
 * verde-sinal #00E599 = "a venda passou por aqui".
 */
export function CommerceSignal({
  scene,
  path,
  intensity = 1,
}: {
  scene: SceneKey;
  path: [number, number, number][];
  intensity?: number;
}) {
  const group = useRef<Group>(null);
  const tRef = useRef(0);
  const lastT = useRef(-1);

  // geometria do rastro (TubeGeometry-like via quase linha de segmentos)
  const curve = useMemo(() => new CatmullRomCurve3(path.map((p) => new Vector3(...p))), [path]);

  useEffect(() => {
    const g = group.current;
    if (!g || lastT.current !== -1) return;
    lastT.current = 0;
  }, []);

  useFrame(({ clock }, dt) => {
    const g = group.current;
    if (!g || !g.parent?.visible) return;
    const w = store.w[scene];
    g.visible = w > 0.03;
    if (!g.visible) return;
    tRef.current = damp(tRef.current, w, 3.2, dt);
    const t = tRef.current;
    const time = clock.elapsedTime;
    g.children.forEach((c) => {
      const u = (time * 0.16 + (c.userData.off as number)) % 1;
      const p = curve.getPoint(t * u);
      c.position.copy(p);
    });
  });

  const pts = curve.getPoints(28);
  const lineGeo = useMemo(() => {
    const geo = new BufferGeometry().setFromPoints(pts);
    return geo;
  }, [pts]);

  return (
    <group ref={group}>
      <line>
        {/* eslint-disable-next-line react/no-unknown-property */}
        <primitive object={lineGeo} attach="geometry" />
        <meshBasicMaterial
          color={GREEN}
          transparent
          opacity={0.28 * intensity}
          blending={AdditiveBlending}
        />
      </line>
      {[0.2, 0.55, 0.9].map((off, i) => (
        <mesh key={i} userData={{ off, dyn: true }}>
          <sphereGeometry args={[0.05 + i * 0.012, 10, 10]} />
          <meshBasicMaterial
            color={GREEN}
            transparent
            opacity={(0.85 - i * 0.24) * intensity}
            blending={AdditiveBlending}
          />
        </mesh>
      ))}
    </group>
  );
}
