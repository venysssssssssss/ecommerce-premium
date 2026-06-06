'use client';

import React from 'react';
import Link from 'next/link';

export interface Breadcrumb {
  label: string;
  href?: string;
}

export interface PageHeaderProps {
  title: string;
  subtitle?: string;
  /** Primary action button (top right) */
  action?: React.ReactNode;
  /** Deprecated: use breadcrumbs instead */
  prefix?: React.ReactNode;
  /** Breadcrumb trail with clickable links */
  breadcrumbs?: Breadcrumb[];
}

export function PageHeader({ title, subtitle, action, prefix, breadcrumbs }: PageHeaderProps) {
  return (
    <div className="flex items-center justify-between mb-6" data-testid="page-header">
      <div className="flex items-center gap-3">
        {prefix}
        <div>
          {breadcrumbs && breadcrumbs.length > 0 && (
            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 mb-1">
              {breadcrumbs.map((crumb, i) => (
                <React.Fragment key={i}>
                  {i > 0 && (
                    <span className="text-[var(--text-faint)] text-xs">/</span>
                  )}
                  {crumb.href ? (
                    <Link
                      href={crumb.href}
                      className="text-xs text-[var(--text-soft)] hover:text-[var(--text)] transition-colors"
                    >
                      {crumb.label}
                    </Link>
                  ) : (
                    <span className="text-xs text-[var(--text-faint)]">{crumb.label}</span>
                  )}
                </React.Fragment>
              ))}
            </nav>
          )}
          <h1 className="text-2xl font-bold">{title}</h1>
          {subtitle && <p className="text-[var(--text-soft)] text-sm">{subtitle}</p>}
        </div>
      </div>
      {action && <div>{action}</div>}
    </div>
  );
}
