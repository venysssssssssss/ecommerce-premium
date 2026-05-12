'use client';

import { Store } from 'lucide-react';

interface StoreSwitcherProps {
  collapsed?: boolean;
}

export function StoreSwitcher({ collapsed = false }: StoreSwitcherProps) {
  // TODO: When SaaS multi-tenant is ready, fetch from GET /admin/tenant
  const storeName = 'Thuram Cell';

  if (collapsed) {
    return (
      <div className="p-2 flex justify-center" title={storeName}>
        <Store className="h-5 w-5 text-gold" />
      </div>
    );
  }

  return (
    <div className="px-4 py-2 flex items-center gap-2 text-sm text-[#F5F5F5]">
      <Store className="h-4 w-4 text-gold shrink-0" />
      <span className="truncate">{storeName}</span>
    </div>
  );
}
