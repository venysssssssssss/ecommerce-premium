'use client';

import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Group } from 'three';
import { store } from './shared';
import { CAPTURES } from './scenes';
import { UiPlane, useSceneOpacity } from './ui-plane';

/**
 * Universo de vitrines: duas pistas espaciais com capturas reais dos
 * templates do produto, contra-movendo em profundidades diferentes.
 * A velocidade respira com a velocidade de scroll.
 */
export function StoresScene({ lite }: { lite: boolean }) {
  const ref = useSceneOpacity('stores', 0.96);
  const laneA = useRef<Group>(null);
  const laneB = useRef<Group>(null);

  const lanes = useMemo(
    () => [
      {
        ref: laneA,
        y: 1.02,
        z: -1.6,
        dir: -1,
        planes: [
          { url: CAPTURES.hangar, x: -4.2 },
          { url: CAPTURES.obra, x: -0.2 },
          { url: CAPTURES.bossa, x: 3.8 },
        ],
      },
      {
        ref: laneB,
        y: -1.02,
        z: -2.6,
        dir: 1,
        planes: [
          { url: CAPTURES.editorial, x: -3.4 },
          { url: CAPTURES.bossa, crop: { x: 0, y: 0.45, w: 1, h: 0.55 }, x: 0.8 },
          { url: CAPTURES.hangar, crop: { x: 0, y: 0.45, w: 1, h: 0.55 }, x: 4.8 },
        ],
      },
    ],
    [],
  );

  useFrame((_, dt) => {
    const speed = 0.22 + Math.min(1.2, store.scrollV * 0.5);
    for (const lane of lanes) {
      const g = lane.ref.current;
      if (!g || !g.parent?.visible) continue;
      g.children.forEach((c) => {
        c.position.x += lane.dir * speed * dt;
        if (c.position.x < -6.2) c.position.x += 12.4;
        if (c.position.x > 6.2) c.position.x -= 12.4;
      });
    }
  });

  const active = lite ? lanes.slice(0, 1) : lanes;
  return (
    <group ref={ref}>
      {active.map((lane, li) => (
        <group key={li} ref={lane.ref} position={[0, lane.y, lane.z]} rotation={[0, li === 0 ? 0.06 : -0.06, 0]}>
          {lane.planes.map((p, i) => (
            <UiPlane
              key={i}
              url={p.url}
              crop={'crop' in p ? p.crop : undefined}
              size={[2.05, 1.28]}
              position={[p.x, 0, 0]}
            />
          ))}
        </group>
      ))}
    </group>
  );
}
