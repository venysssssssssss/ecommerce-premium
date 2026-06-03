'use client';

import React from 'react';
import { Search } from 'lucide-react';
import { cn } from './cn';

interface DataToolbarProps {
  searchValue: string;
  onSearchChange: (value: string) => void;
  searchPlaceholder?: string;
  filters?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}

export function DataToolbar({
  searchValue,
  onSearchChange,
  searchPlaceholder = 'Buscar...',
  filters,
  actions,
  className,
}: DataToolbarProps) {
  return (
    <div className={cn('flex flex-wrap gap-3 items-center', className)}>
      <div className="relative flex-1 max-w-xs">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" strokeWidth={1.6} />
        <input
          placeholder={searchPlaceholder}
          className="w-full rounded-lg border border-ink-200 bg-white py-2 pl-10 pr-3 text-sm text-ink-950 placeholder:text-ink-400 transition-all focus:border-accent focus:outline-none focus:ring-2 focus:ring-green-500/20"
          value={searchValue}
          onChange={(e) => onSearchChange(e.target.value)}
        />
      </div>
      {filters && <div className="flex gap-2">{filters}</div>}
      <div className="flex-1" />
      {actions && <div className="flex gap-2">{actions}</div>}
    </div>
  );
}
