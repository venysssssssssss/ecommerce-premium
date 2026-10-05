'use client';

import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { CurvePath, CatmullRomCurve3, LineCurve3, Vector3 } from 'three';
import { damp, store } from './shared';
import { CommerceSignal } from './commerce-signal';
import { useSceneOpacity } from './ui-plane';

/**
 * Ato 07 Loop do Relacionamento: o sinal que retornou ao cliente volta
 * para loja — um caminho elíptico/loop (a viagem nunca termina).
 */
export function LoopScene() {
  const ref = useSceneOpacity('loop');
  const tRef = useRef(0);
  const curvePath = useMemo(() => {
    const path = new CurvePath<Vector3>();
    path.add(
      new CatmullRomCurve3([
        new Vector3(-2.6, 0.5, -0.4),
        new Vector3(0, 1.6, -0.8),
        new Vector3(2.6, 0.4, -0.5),
        new Vector3(0.6, -0.4, -1.1),
        new Vector3(-1.4, 0.0, -0.9),
        new Vector3(-2.6, 0.5, -0.4),
      ]),
    );
    return path;
  }, []);

  useFrame((_, dt) => {
    tRef.current = damp(tRef.current, store.w.loop, 3, dt);
  });

  const pts = useMemo(() => {
    const p: Vector3[] = [];
    for (let i = 0; i < 40; i++) p.push(curvePath.getPoint(i / 40));
    return p;
  }, [curvePath]);
  const curve = useMemo(() => new CatmullRomCurve3(pts, true), [pts]);

  return (
    <group ref={ref}>
      <CommerceSignal
        scene="loop"
        intensity={0.85}
        path={curve.getPoints(10).map((p) => [p.x, p.y, p.z] as [number, number, number])}
      />
    </group>
  );
}
