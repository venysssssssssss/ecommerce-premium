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
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#A0A0A0]" />
        <input
          placeholder={searchPlaceholder}
          className="w-full bg-[#242424] border border-[#2E2E2E] rounded-lg py-2 pl-10 pr-3 text-sm text-[#F5F5F5] placeholder:text-[#A0A0A0] focus:outline-none focus:border-[#C9A84C]/50 focus:ring-2 focus:ring-[#C9A84C]/10 transition-all"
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
