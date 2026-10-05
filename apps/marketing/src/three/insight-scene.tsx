'use client';

import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { InstancedMesh, Object3D, Vector3 } from 'three';
import { damp, store, GREEN, INK_SOFT } from './shared';
import { CommerceSignal } from './commerce-signal';
import { useSceneOpacity } from './ui-plane';

const N = 72;
const BEACONS: [number, number, number][] = [
  [-2.2, -0.9, -0.6],
  [0.2, -0.9, -1.1],
  [2.5, -0.9, -0.5],
];

/**
 * Ato 06 Cada número: sinais dispersos convergem para 3 beacons verdes —
 * os 3 tipos de insight real do admin (envio, estoque, campeão ABC).
 */
export function InsightScene() {
  const ref = useSceneOpacity('insight');
  const dots = useRef<InstancedMesh>(null);
  const beacons = useRef<(import('three').Mesh | null)[]>([]);
  const rings = useRef<(import('three').Mesh | null)[]>([]);
  const dummy = useMemo(() => new Object3D(), []);
  const tRef = useRef(0);

  const { from, to } = useMemo(() => {
    const from: Vector3[] = [];
    const to: Vector3[] = [];
    for (let i = 0; i < N; i++) {
      from.push(
        new Vector3(Math.random() * 9 - 4.5, Math.random() * 4.6 - 2.1, Math.random() * -3 - 0.4),
      );
      const b = BEACONS[i % 3];
      const a = (i / N) * Math.PI * 2 * 7;
      to.push(new Vector3(b[0] + Math.cos(a) * 0.22, b[1] + 0.15 + ((i / 3) % 8) * 0.11, b[2] + Math.sin(a) * 0.22));
    }
    return { from, to };
  }, []);
  const tmp = useMemo(() => new Vector3(), []);

  useFrame(({ clock }, dt) => {
    tRef.current = damp(tRef.current, store.w.insight, 3.4, dt);
    const t = tRef.current;
    const m = dots.current;
    if (m && m.parent?.visible) {
      for (let i = 0; i < N; i++) {
        const e = t * t * (3 - 2 * t);
        tmp.lerpVectors(from[i], to[i], e);
        tmp.y += Math.sin(clock.elapsedTime * 0.9 + i) * 0.05 * (1 - e);
        dummy.position.copy(tmp);
        dummy.scale.setScalar(0.035 + e * 0.015);
        dummy.updateMatrix();
        m.setMatrixAt(i, dummy.matrix);
      }
      m.instanceMatrix.needsUpdate = true;
    }
    BEACONS.forEach((_, i) => {
      const b = beacons.current[i];
      if (b) {
        const grow = Math.max(0.001, t);
        b.scale.set(grow, grow * (1 + Math.sin(clock.elapsedTime * 2 + i) * 0.06), grow);
      }
      const r = rings.current[i];
      if (r) {
        const p = (clock.elapsedTime * 0.5 + i * 0.33) % 1;
        r.scale.setScalar((0.4 + p * 1.5) * t);
        const mat = r.material as import('three').MeshBasicMaterial;
        mat.opacity = 0.4 * (1 - p) * (store.w.insight > 0.05 ? 1 : 0);
      }
    });
  });

  return (
    <group ref={ref}>
      <instancedMesh ref={dots} args={[undefined, undefined, N]} frustumCulled={false}>
        <sphereGeometry args={[1, 8, 8]} />
        <meshBasicMaterial color={INK_SOFT} transparent />
      </instancedMesh>
      {BEACONS.map((p, i) => (
        <group key={i} position={p}>
          <mesh
            ref={(el) => {
              beacons.current[i] = el;
            }}
            position={[0, 0.6, 0]}
          >
            <cylinderGeometry args={[0.05, 0.09, 1.2, 12]} />
            <meshStandardMaterial
              color={GREEN}
              emissive={GREEN}
              emissiveIntensity={0.6}
              transparent
            />
          </mesh>
          <mesh
            ref={(el) => {
              rings.current[i] = el;
            }}
            rotation={[-Math.PI / 2, 0, 0]}
            position={[0, 0.02, 0]}
          >
            <ringGeometry args={[0.3, 0.36, 32]} />
            <meshBasicMaterial color={GREEN} transparent opacity={0.3} side={2} userData={{ dyn: true }} />
          </mesh>
        </group>
      ))}
      <CommerceSignal
        scene="insight"
        intensity={0.7}
        path={[
          [-2.2, -0.8, -0.4],
          [0.2, -0.4, -0.9],
          [2.5, -0.35, -0.4],
        ]}
      />
    </group>
  );
}
