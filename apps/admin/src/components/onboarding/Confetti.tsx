'use client';

import { useMemo } from 'react';

const COLORS = ['#00E599', '#00B87C', '#F5C518', '#3B82F6', '#F97316', '#A855F7', '#EC4899'];

/** Lightweight CSS confetti burst (uses the `confettiFall` keyframe). */
export function Confetti({ count = 40 }: { count?: number }) {
  const particles = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        id: i,
        left: Math.random() * 100,
        delay: Math.random() * 2,
        duration: 2 + Math.random() * 3,
        color: COLORS[Math.floor(Math.random() * COLORS.length)],
        size: 6 + Math.random() * 8,
      })),
    [count],
  );

  return (
    <div className="pointer-events-none fixed inset-0 z-50 overflow-hidden" aria-hidden="true">
      {particles.map((p) => (
        <div
          key={p.id}
          className="absolute rounded-sm"
          style={{
            left: `${p.left}%`,
            top: '-10px',
            width: p.size,
            height: p.size * 1.4,
            backgroundColor: p.color,
            animation: `confettiFall ${p.duration}s ease-in ${p.delay}s both`,
            opacity: 0,
          }}
        />
      ))}
    </div>
  );
}
