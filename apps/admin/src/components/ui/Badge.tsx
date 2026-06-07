'use client';

import React from 'react';

export type BadgeVariant = 'accent' | 'dark' | 'danger' | 'warning' | 'info' | 'neutral';
export type BadgeSize = 'sm' | 'md';

const VARIANT_STYLES: Record<BadgeVariant, string> = {
  accent: 'bg-[var(--green-50)] text-[var(--accent-text)]',
  dark: 'bg-[var(--ink-950)] text-[var(--white)]',
  danger: 'bg-[var(--danger-tint)] text-[var(--danger)]',
  warning: 'bg-[var(--warning-tint)] text-[var(--warning)]',
  info: 'bg-blue-50 text-blue-700',
  neutral: 'bg-[var(--ink-100)] text-[var(--text-soft)]',
};

const SIZE_STYLES: Record<BadgeSize, string> = {
  sm: 'text-[10.5px] px-2 py-0.5',
  md: 'text-xs px-2.5 py-1',
};

export interface BadgeProps {
  variant?: BadgeVariant;
  size?: BadgeSize;
  className?: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
}

export function Badge({ variant = 'neutral', size = 'sm', className, style, children }: BadgeProps) {
  return (
    <span
      className={[
        'inline-flex items-center gap-1 font-semibold rounded-full whitespace-nowrap',
        VARIANT_STYLES[variant],
        SIZE_STYLES[size],
        className,
      ].filter(Boolean).join(' ')}
      style={style}
    >
      {children}
    </span>
  );
}
