'use client';

import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import { SRGBColorSpace, type Group, type Material, type Mesh } from 'three';
import { damp, store, type SceneKey } from './shared';

type Crop = { x: number; y: number; w: number; h: number };

/** Plano texturizado com captura real do produto. Crop opcional (região da textura). */
export function UiPlane({
  url,
  size,
  crop,
  ...props
}: {
  url: string;
  size: [number, number];
  crop?: Crop;
} & Omit<React.ComponentProps<'mesh'>, 'children'>) {
  const tex = useTexture(url);
  const texture = useMemo(() => {
    const t = crop ? tex.clone() : tex;
    t.colorSpace = SRGBColorSpace;
    if (crop) {
      t.repeat.set(crop.w, crop.h);
      t.offset.set(crop.x, crop.y);
    }
    t.needsUpdate = true;
    return t;
  }, [tex, crop]);
  return (
    <mesh {...props}>
      <planeGeometry args={size} />
      <meshBasicMaterial map={texture} toneMapped={false} transparent opacity={0} />
    </mesh>
  );
}

/** Aplica `opacity = w * base` em todos os materiais do grupo, todo frame (barato). */
export function useSceneOpacity(key: SceneKey, max = 1, also?: SceneKey) {
  const ref = useRef<Group>(null);
  const mats = useRef<{ m: Material; base: number }[]>([]);
  useFrame((_, dt) => {
    const g = ref.current;
    if (!g) return;
    const target = Math.max(store.w[key], also ? store.w[also] : 0) * max;
    const cur = g.userData._o ?? 0;
    const o = damp(cur, target, 5, dt);
    g.userData._o = o;
    g.visible = o > 0.015;
    if (!g.visible) return;
    if (mats.current.length === 0) {
      g.traverse((obj) => {
        const mesh = obj as Mesh;
        const m = mesh.material as Material | undefined;
        if (m && 'opacity' in m) {
          m.transparent = true;
          if (m.userData?.dyn) return; // opacidade animada pelo próprio componente
          mats.current.push({ m, base: m.opacity > 0 ? m.opacity : 1 });
        }
      });
    }
    for (const { m, base } of mats.current) m.opacity = o * base;
  });
  return ref;
}
