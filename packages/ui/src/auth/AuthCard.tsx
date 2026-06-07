'use client';

import React from 'react';
import { useEntrance } from './useEntrance';

interface AuthCardProps {
  children: React.ReactNode;
  className?: string;
}

/**
 * Single-column auth container (no dark brand panel). Use on the storefront,
 * where the surface is tenant-branded and lives inside header/footer chrome —
 * the FastShopping split-screen panel would clash. Keeps the `.auth` scope so
 * all E2 form components are styled, and drives the entrance reveal.
 */
export function AuthCard({ children, className }: AuthCardProps) {
  const entered = useEntrance();
  return (
    <div className={`auth auth--card${entered ? ' is-entered' : ''}${className ? ` ${className}` : ''}`}>
      <div className="formside">
        <div className="formwrap">{children}</div>
      </div>
    </div>
  );
}
