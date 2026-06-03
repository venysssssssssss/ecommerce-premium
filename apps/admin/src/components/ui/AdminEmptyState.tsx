'use client';

import React from 'react';
import { Inbox } from 'lucide-react';

export interface AdminEmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
}

export function AdminEmptyState({
  icon,
  title,
  description,
  action,
}: AdminEmptyStateProps) {
  return (
    <div
      className="card-admin p-12 flex flex-col items-center justify-center text-center"
      data-testid="empty-state"
    >
      <div className="text-ink-400 mb-3">
        {icon || <Inbox className="h-12 w-12 mx-auto" />}
      </div>
      <h3 className="text-lg font-semibold text-ink-500 mb-1">{title}</h3>
      {description && (
        <p className="text-sm text-ink-400 max-w-sm mb-4">{description}</p>
      )}
      {action && <div>{action}</div>}
    </div>
  );
}
