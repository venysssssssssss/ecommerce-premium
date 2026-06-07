'use client';

import React from 'react';
import { useEntrance } from './useEntrance';

interface AuthShellProps {
  /** Left dark brand/data panel (usually <BrandPanel/>). */
  brand: React.ReactNode;
  /** Right form panel content. */
  children: React.ReactNode;
  /** Extra class on the `.auth` root. */
  className?: string;
}

/**
 * Split-screen auth shell (grid 1.05fr / 1fr, collapses to single column
 * below 920px). Owns the entrance animation state via `is-entered`.
 * Presentational only — no auth logic.
 */
export function AuthShell({ brand, children, className }: AuthShellProps) {
  const entered = useEntrance();
  return (
    <div className={`auth${entered ? ' is-entered' : ''}${className ? ` ${className}` : ''}`}>
      <aside className="brandside">
        <div className="aurora" aria-hidden="true" />
        <div className="grid-bg" aria-hidden="true" />
        {brand}
      </aside>
      <main className="formside">
        <div className="formwrap">{children}</div>
      </main>
    </div>
  );
}
