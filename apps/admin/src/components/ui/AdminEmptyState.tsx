'use client';

import React from 'react';
import { Inbox, Search, AlertCircle } from 'lucide-react';

export type EmptyStateVariant = 'no-data' | 'no-results' | 'error';

export interface AdminEmptyStateProps {
  icon?: React.ReactNode;
  illustration?: React.ComponentType<{ className?: string }>;
  title: string;
  description?: string;
  action?: React.ReactNode;
  variant?: EmptyStateVariant;
}

const VARIANT_CONFIG: Record<
  EmptyStateVariant,
  { Icon: React.ComponentType<{ className?: string }>; className: string }
> = {
  'no-data': {
    Icon: Inbox,
    className: 'text-[var(--text-faint)]',
  },
  'no-results': {
    Icon: Search,
    className: 'text-[var(--text-faint)]',
  },
  error: {
    Icon: AlertCircle,
    className: 'text-[var(--danger)]',
  },
};

function EmptySvg({ variant }: { variant: EmptyStateVariant }) {
  if (variant === 'no-data') {
    return (
      <svg width="80" height="80" viewBox="0 0 80 80" fill="none" aria-hidden="true">
        <rect x="10" y="30" width="60" height="40" rx="4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M25 30V20a15 15 0 0 1 30 0v10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        <circle cx="40" cy="52" r="3" fill="currentColor" />
        <path d="M40 55v-6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    );
  }

  if (variant === 'no-results') {
    return (
      <svg width="80" height="80" viewBox="0 0 80 80" fill="none" aria-hidden="true">
        <circle cx="35" cy="35" r="16" stroke="currentColor" strokeWidth="1.5" />
        <path d="M47 47l14 14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M28 35h14M35 28v14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        <circle cx="55" cy="55" r="10" stroke="currentColor" strokeWidth="1" strokeDasharray="3 3" />
        <path d="M62 62l6 6" stroke="currentColor" strokeWidth="1" strokeDasharray="3 3" />
      </svg>
    );
  }

  return (
    <svg width="80" height="80" viewBox="0 0 80 80" fill="none" aria-hidden="true">
      <circle cx="40" cy="40" r="30" stroke="currentColor" strokeWidth="1.5" />
      <path d="M40 25v25M40 55v2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <rect x="24" y="62" width="32" height="4" rx="2" fill="currentColor" opacity="0.2" />
      <rect x="28" y="68" width="24" height="3" rx="1.5" fill="currentColor" opacity="0.1" />
    </svg>
  );
}

export function AdminEmptyState({
  icon,
  illustration: Illustration,
  title,
  description,
  action,
  variant = 'no-data',
}: AdminEmptyStateProps) {
  const config = VARIANT_CONFIG[variant];

  return (
    <div
      className="card-admin p-12 flex flex-col items-center justify-center text-center animate-fadeIn"
      data-testid="empty-state"
    >
      <div className={`mb-3 ${config.className}`}>
        {Illustration ? <Illustration /> : icon || <EmptySvg variant={variant} />}
      </div>
      <h3 className="text-lg font-semibold text-[var(--text-soft)] mb-1">{title}</h3>
      {description && (
        <p className="text-sm text-[var(--text-faint)] max-w-sm mb-4">{description}</p>
      )}
      {action && <div>{action}</div>}
    </div>
  );
}
