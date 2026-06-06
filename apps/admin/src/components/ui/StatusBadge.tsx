'use client';

import { Badge } from './Badge';
import type { BadgeVariant } from './Badge';

export type StatusBadgeVariant = 'success' | 'danger' | 'warning' | 'neutral' | 'info';

const STATUS_MAP: Record<
  StatusBadgeVariant,
  { variant: BadgeVariant; label: (status: string) => string }
> = {
  success: {
    variant: 'accent',
    label: () => 'Concluido',
  },
  danger: {
    variant: 'danger',
    label: () => 'Cancelado',
  },
  warning: {
    variant: 'warning',
    label: () => 'Pendente',
  },
  neutral: {
    variant: 'neutral',
    label: (s) => s.replace(/_/g, ' '),
  },
  info: {
    variant: 'info',
    label: (s) => s.replace(/_/g, ' '),
  },
};

interface StatusBadgeProps {
  status: string;
  variant?: StatusBadgeVariant;
  className?: string;
}

export function StatusBadge({ status, variant = 'neutral', className }: StatusBadgeProps) {
  const config = STATUS_MAP[variant];

  return (
    <Badge variant={config.variant} size="sm" className={className}>
      {config.label(status)}
    </Badge>
  );
}
