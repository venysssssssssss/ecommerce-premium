import React from 'react';
import { cn } from './cn';

type BadgeVariant = 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'gold';

interface StatusBadgeProps {
  children: React.ReactNode;
  variant?: BadgeVariant;
  showDot?: boolean;
  className?: string;
}

const variantStyles: Record<BadgeVariant, string> = {
  success: 'bg-green-50 text-green-700 border-green-200',
  warning: 'bg-[#FFF4E5] text-[#A66A00] border-[#E08A1E]/20',
  danger: 'bg-[var(--danger-tint)] text-[var(--danger)] border-[var(--danger)]/20',
  info: 'bg-ink-100 text-ink-700 border-ink-200',
  neutral: 'bg-ink-100 text-ink-500 border-ink-200',
  gold: 'bg-green-50 text-green-700 border-green-200',
};

const dotColors: Record<BadgeVariant, string> = {
  success: 'bg-green-700',
  warning: 'bg-[#E08A1E]',
  danger: 'bg-[var(--danger)]',
  info: 'bg-ink-500',
  neutral: 'bg-ink-400',
  gold: 'bg-accent',
};

export function StatusBadge({
  children,
  variant = 'neutral',
  showDot = true,
  className,
}: StatusBadgeProps) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border', variantStyles[variant], className)}>
      {showDot && <span className={cn('inline-block w-2 h-2 rounded-full', dotColors[variant])} />}
      {children}
    </span>
  );
}
