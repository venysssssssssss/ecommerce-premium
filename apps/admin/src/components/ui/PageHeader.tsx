'use client';

import React from 'react';

export interface PageHeaderProps {
  title: string;
  subtitle?: string;
  /** Primary action button (top right) */
  action?: React.ReactNode;
  /** Breadcrumb or back link */
  prefix?: React.ReactNode;
}

export function PageHeader({ title, subtitle, action, prefix }: PageHeaderProps) {
  return (
    <div className="flex items-center justify-between mb-6" data-testid="page-header">
      <div className="flex items-center gap-3">
        {prefix}
        <div>
          <h1 className="text-2xl font-bold">{title}</h1>
          {subtitle && <p className="text-premium-muted text-sm">{subtitle}</p>}
        </div>
      </div>
      {action && <div>{action}</div>}
    </div>
  );
}
