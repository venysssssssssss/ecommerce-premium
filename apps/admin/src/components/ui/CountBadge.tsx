'use client';

import React from 'react';
import type { BadgeVariant, BadgeSize } from './Badge';
import { Badge } from './Badge';

export type { BadgeVariant, BadgeSize };
export { Badge };

export interface CountBadgeProps {
  count: number;
  max?: number;
  variant?: BadgeVariant;
  size?: BadgeSize;
}

export function CountBadge({ count, max = 99, variant = 'neutral', size = 'sm' }: CountBadgeProps) {
  const display = count > max ? `${max}+` : String(count);
  return <Badge variant={variant} size={size}>{display}</Badge>;
}
