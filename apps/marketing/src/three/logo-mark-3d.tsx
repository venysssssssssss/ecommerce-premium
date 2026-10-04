'use client';

import { useMemo } from 'react';
import { BoxGeometry, Matrix4 } from 'three';
import { GREEN, INK } from './shared';

/**
 * Marca FastShopping (3 barras ascendentes, skewX -13°, Brand Book) em 3D.
 * Geometria compartilhada por instância via useMemo; barras em BoxGeometry
 * com shear aplicado no espaço canônico 34×32.
 */
export function LogoMark3D({
  scale = 1,
  depth = 0.9,
}: {
  scale?: number;
  depth?: number;
}) {
  // barras canônicas: x, y, w, h no viewBox 34×32 (y cresce para baixo no SVG)
  const bars = useMemo(() => {
    const raw = [
      { x: 3, y: 19, w: 7, h: 11, ink: true },
      { x: 13, y: 11, w: 7, h: 19, ink: true },
      { x: 23, y: 3, w: 7, h: 27, ink: false },
    ];
    // skewX(-13°): x' = x - tan(13°)·y
    const shear = new Matrix4().makeShear(-Math.tan((13 * Math.PI) / 180), 0, 0, 0, 0, 0);
    return raw.map((b) => {
      const w = (b.w / 34) * scale;
      const h = (b.h / 32) * scale;
      const g = new BoxGeometry(w, h, 0.28 * scale * depth);
      g.applyMatrix4(shear);
      // centra: meio da barra → origem no centro do viewBox, y invertido (mundo ↑)
      const cx = (b.x + b.w / 2) / 34 - 0.5;
      const cy = 0.5 - (b.y + b.h / 2) / 32;
      g.translate(cx * scale, cy * scale, 0);
      return { g, ink: b.ink };
    });
  }, [scale, depth]);

  return (
    <group>
      {bars.map((b, i) => (
        <mesh key={i} geometry={b.g}>
          {b.ink ? (
            <meshStandardMaterial color={INK} roughness={0.4} metalness={0.05} transparent />
          ) : (
            <meshStandardMaterial
              color={GREEN}
              emissive={GREEN}
              emissiveIntensity={0.28}
              roughness={0.35}
              transparent
            />
          )}
        </mesh>
      ))}
    </group>
  );
}
