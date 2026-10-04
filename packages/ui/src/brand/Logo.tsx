import React from 'react';
import { FastShoppingBrand } from './fastshopping';

export type LogoSize = 'sm' | 'md' | 'lg';

const SIZES: Record<LogoSize, { mark: number; text: number; gap: number }> = {
  sm: { mark: 16, text: 15, gap: 7 },
  md: { mark: 26, text: 21, gap: 9 },
  lg: { mark: 46, text: 34, gap: 12 },
};

export interface LogoProps {
  size?: LogoSize;
  /** Render mark + wordmark in a single ink color (no green accent bar). */
  mono?: boolean;
  /** Hide the wordmark, render the 3-bar mark only. */
  markOnly?: boolean;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * FastShopping logo — 3-bar ascending mark (skewX -13°, rx 7) + wordmark.
 * Canonical geometry (Brand Book). Mark inherits `currentColor` for ink bars;
 * the tallest bar uses Signal Green unless `mono`.
 */
export function LogoMark({ size = 'md', mono = false }: { size?: LogoSize; mono?: boolean }) {
  const px = SIZES[size].mark;
  const accent = mono ? 'currentColor' : FastShoppingBrand.colors.accent;
  return (
    <svg
      width={px}
      height={px}
      viewBox="0 0 34 32"
      fill="none"
      aria-hidden="true"
      role="img"
      style={{ display: 'block', flexShrink: 0, verticalAlign: 'middle' }}
    >
      <g transform="skewX(-13)">
        <rect x="3" y="19" width="7" height="11" rx="7" fill="currentColor" />
        <rect x="13" y="11" width="7" height="19" rx="7" fill="currentColor" />
        <rect x="23" y="3" width="7" height="27" rx="7" fill={accent} />
      </g>
    </svg>
  );
}

export function Logo({ size = 'md', mono = false, markOnly = false, className, style }: LogoProps) {
  const cfg = SIZES[size];
  return (
    <span
      className={className}
      style={{ display: 'inline-flex', alignItems: 'center', gap: cfg.gap, lineHeight: 1, ...style }}
      aria-label="FastShopping"
    >
      <LogoMark size={size} mono={mono} />
      {!markOnly && (
        <span
          style={{
            fontFamily: FastShoppingBrand.typography.fontDisplay,
            fontWeight: 800,
            fontSize: cfg.text,
            letterSpacing: '-0.02em',
            transform: 'translateY(-0.5px)',
            color: 'var(--text, #0A0A0B)',
          }}
        >
          Fast<span style={{ fontWeight: 500 }}>Shopping</span>
        </span>
      )}
    </span>
  );
}

export default Logo;
