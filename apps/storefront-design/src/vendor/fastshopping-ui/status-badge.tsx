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
  success: 'bg-green-500/10 text-green-400 border-green-500/20',
  warning: 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20',
  danger: 'bg-red-500/10 text-red-400 border-red-500/20',
  info: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
  neutral: 'bg-[#242424] text-[#A0A0A0] border-[#2E2E2E]',
  gold: 'bg-[#C9A84C]/10 text-[#C9A84C] border-[#C9A84C]/20',
};

const dotColors: Record<BadgeVariant, string> = {
  success: 'bg-green-500 shadow-[0_0_6px_rgba(34,197,94,0.4)]',
  warning: 'bg-yellow-500 shadow-[0_0_6px_rgba(245,158,11,0.4)]',
  danger: 'bg-red-500 shadow-[0_0_6px_rgba(239,68,68,0.4)]',
  info: 'bg-blue-500 shadow-[0_0_6px_rgba(59,130,246,0.4)]',
  neutral: 'bg-[#A0A0A0]',
  gold: 'bg-[#C9A84C] shadow-[0_0_6px_rgba(201,168,76,0.4)]',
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
