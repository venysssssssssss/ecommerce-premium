'use client';

import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Line } from '@react-three/drei';
import { Group, Vector3 } from 'three';
import { damp, store, GREEN_PRESS, INK } from './shared';
import { CAPTURES } from './scenes';
import { CommerceSignal } from './commerce-signal';
import { UiPlane, useSceneOpacity } from './ui-plane';

/**
 * Ato 05 Sala de Controle: dashboard real central, rodeado por painéis-módulo
 * (recortes da própria captura) em órbita na profundidade.
 */
export function RoomScene() {
  const ref = useSceneOpacity('room');
  const orbit = useRef<Group>(null);

  const modules = useMemo(
    () => [
      { crop: { x: 0.02, y: 0.72, w: 0.28, h: 0.26 }, pos: [-2.15, 1.05, -0.9] },
      { crop: { x: 0.04, y: 0.2, w: 0.3, h: 0.4 }, pos: [-2.4, -0.85, -1.2] },
      { crop: { x: 0.62, y: 0.55, w: 0.34, h: 0.4 }, pos: [3.15, 0.95, -1.1] },
      { crop: { x: 0.6, y: 0.04, w: 0.36, h: 0.32 }, pos: [3.05, -1.05, -0.8] },
    ],
    [],
  );

  const center = useMemo(() => new Vector3(0.55, 0.05, -0.2), []);
  const linePoints = useMemo(
    () => modules.map((m) => [new Vector3().fromArray(m.pos as [number, number, number]), center]),
    [modules, center],
  );

  useFrame((_, dt) => {
    const o = orbit.current;
    if (!o || !o.parent?.visible) return;
    const w = store.w.room;
    o.rotation.y = damp(o.rotation.y, 0.16 * (1 - w), 3, dt); // assenta quando em foco
  });

  return (
    <group ref={ref}>
      <UiPlane
        url={CAPTURES.admin}
        size={[4.3, 2.42]}
        position={[0.55, 0.05, -0.2]}
        rotation={[0, -0.1, 0]}
      />
      <mesh position={[0.55, 0.05, -0.26]}>
        <planeGeometry args={[4.46, 2.58]} />
        <meshBasicMaterial color={INK} transparent opacity={0.9} />
      </mesh>
      <group ref={orbit}>
        {modules.map((m, i) => (
          <UiPlane
            key={i}
            url={CAPTURES.admin}
            crop={m.crop}
            size={[1.15, 0.78]}
            position={m.pos as [number, number, number]}
            rotation={[0, m.pos[0] < 0 ? 0.3 : -0.3, 0]}
          />
        ))}
        {linePoints.map((pts, i) => (
          <Line key={i} points={pts} color={GREEN_PRESS} lineWidth={1} transparent opacity={0.55} />
        ))}
      </group>
      {/* o sinal chegando de venda, entrando no dashboard */}
      <CommerceSignal
        scene="room"
        intensity={0.75}
        path={[
          [-3.2, -0.6, 1.4],
          [-1.4, 0.4, 0.4],
          [0.55, 0.15, -0.3],
        ]}
      />
    </group>
  );
}
