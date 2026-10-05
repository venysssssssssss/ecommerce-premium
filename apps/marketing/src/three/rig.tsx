'use client';

import { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Vector3 } from 'three';
import { damp, store, SCENE_KEYS } from './shared';
import { CAM } from './scenes';

/** Câmera = soma ponderada das mesas de cena + parallax sutil de ponteiro. */
export function Rig() {
  const camera = useThree((s) => s.camera);
  const look = useRef(new Vector3(0, 0, 0));
  const pos = useMemo(() => new Vector3(), []);
  const tgt = useMemo(() => new Vector3(), []);

  useFrame((_, dt) => {
    const w = store.w;
    let sum = 0;
    for (const k of SCENE_KEYS) sum += w[k];
    if (sum <= 0) sum = 1;
    pos.set(0, 0, 0);
    tgt.set(0, 0, 0);
    for (const k of SCENE_KEYS) {
      const ww = w[k] / sum;
      const c = CAM[k];
      pos.x += c.pos[0] * ww;
      pos.y += c.pos[1] * ww;
      pos.z += c.pos[2] * ww;
      tgt.x += c.look[0] * ww;
      tgt.y += c.look[1] * ww;
      tgt.z += c.look[2] * ww;
    }
    // parallax: revela profundidade, não distrai
    pos.x += store.pointer.x * 0.28;
    pos.y += store.pointer.y * 0.18;

    camera.position.x = damp(camera.position.x, pos.x, 3.2, dt);
    camera.position.y = damp(camera.position.y, pos.y, 3.2, dt);
    camera.position.z = damp(camera.position.z, pos.z, 3.2, dt);
    look.current.x = damp(look.current.x, tgt.x, 3.2, dt);
    look.current.y = damp(look.current.y, tgt.y, 3.2, dt);
    look.current.z = damp(look.current.z, tgt.z, 3.2, dt);
    camera.lookAt(look.current);
  });
  return null;
}
