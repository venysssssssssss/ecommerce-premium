'use client';

import { useMemo } from 'react';

interface StockPoint {
  date: string;
  quantity: number;
}

interface StockChartProps {
  data: StockPoint[];
  width?: number;
  height?: number;
  threshold?: number;
  className?: string;
}

export function StockChart({
  data,
  width = 120,
  height = 32,
  threshold,
  className = '',
}: StockChartProps) {
  const path = useMemo(() => {
    if (!data || data.length < 2) return '';

    const points = data.map((d) => d.quantity);
    const min = Math.min(...points, threshold ?? Infinity);
    const max = Math.max(...points, 0);
    const range = max - min || 1;

    const step = width / (points.length - 1);

    const coords = points.map((v, i) => {
      const x = i * step;
      const y = height - ((v - min) / range) * (height - 4) - 2;
      return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    });

    return coords.join(' ');
  }, [data, width, height, threshold]);

  const thresholdY = useMemo(() => {
    if (threshold == null || !data || data.length < 2) return null;
    const points = data.map((d) => d.quantity);
    const min = Math.min(...points, threshold);
    const max = Math.max(...points, 0);
    const range = max - min || 1;
    return height - ((threshold - min) / range) * (height - 4) - 2;
  }, [data, height, threshold]);

  const isLowStock = useMemo(() => {
    if (!data || data.length === 0) return false;
    const last = data[data.length - 1].quantity;
    return threshold != null && last <= threshold;
  }, [data, threshold]);

  if (!data || data.length < 2) {
    return (
      <svg width={width} height={height} className={className} aria-label="Dados insuficientes para gráfico">
        <rect width={width} height={height} fill="none" />
      </svg>
    );
  }

  const strokeColor = isLowStock ? 'var(--danger)' : 'var(--green-700)';
  const fillColor = isLowStock
    ? 'color-mix(in srgb, var(--danger) 15%, transparent)'
    : 'color-mix(in srgb, var(--green-700) 15%, transparent)';

  const areaPath = path
    ? `${path} L ${width} ${height} L 0 ${height} Z`
    : '';

  return (
    <svg
      width={width}
      height={height}
      className={className}
      viewBox={`0 0 ${width} ${height}`}
      aria-label={`Gráfico de estoque — ${isLowStock ? 'estoque baixo' : 'estoque normal'}`}
    >
      {/* Threshold line */}
      {thresholdY != null && (
        <line
          x1={0} y1={thresholdY} x2={width} y2={thresholdY}
          stroke="var(--warning)"
          strokeWidth="1"
          strokeDasharray="3 2"
          opacity={0.7}
        />
      )}

      {/* Area fill */}
      {areaPath && <path d={areaPath} fill={fillColor} />}

      {/* Line */}
      {path && (
        <path
          d={path}
          fill="none"
          stroke={strokeColor}
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}

      {/* Last point dot */}
      {data.length > 0 && (() => {
        const last = data.length - 1;
        const points = data.map((d) => d.quantity);
        const min = Math.min(...points, threshold ?? Infinity);
        const max = Math.max(...points, 0);
        const range = max - min || 1;
        const step = width / (points.length - 1);
        const x = last * step;
        const y = height - ((data[last].quantity - min) / range) * (height - 4) - 2;
        return (
          <circle
            cx={x.toFixed(1)} cy={y.toFixed(1)}
            r="2.5"
            fill={strokeColor}
          />
        );
      })()}
    </svg>
  );
}
