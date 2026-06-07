'use client';

import { useMemo } from 'react';

interface SparklineProps {
  data: number[];
  width?: number;
  height?: number;
  color?: string;
  strokeWidth?: number;
}

/**
 * Minimal SVG sparkline (7-day trend micro-chart).
 * Renders a single polyline scaled to the container.
 */
export function Sparkline({
  data,
  width = 80,
  height = 24,
  color = 'var(--green-600)',
  strokeWidth = 1.5,
}: SparklineProps) {
  const path = useMemo(() => {
    if (data.length < 2) return '';
    const min = Math.min(...data);
    const max = Math.max(...data);
    const range = max - min || 1;
    const padX = 2;
    const padY = 2;
    const usableW = width - padX * 2;
    const usableH = height - padY * 2;

    const points = data.map((v, i) => {
      const x = padX + (i / (data.length - 1)) * usableW;
      const y = padY + usableH - ((v - min) / range) * usableH;
      return `${x},${y}`;
    });

    return points.join(' ');
  }, [data, width, height]);

  if (data.length < 2) return null;

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      aria-hidden="true"
      className="shrink-0"
    >
      <polyline
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        points={path}
      />
    </svg>
  );
}
