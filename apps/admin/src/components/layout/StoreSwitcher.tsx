'use client';

import { useState, useRef, useEffect } from 'react';
import { Store, ChevronDown } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/lib/auth';
import { FastShoppingBrand } from '@fastshopping/ui';

interface StoreSwitcherProps {
  collapsed?: boolean;
  compact?: boolean;
}

interface StoreInfo {
  id: string;
  name: string;
  slug: string;
}

const STORE_SLUG_KEY = 'fastshopping_admin_store_slug';

export function StoreSwitcher({ collapsed = false, compact = false }: StoreSwitcherProps) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  // Read stores from auth context
  const stores: StoreInfo[] = (user as { stores?: StoreInfo[] } & typeof user)?.stores || [];
  const activeSlug = typeof window !== 'undefined' ? localStorage.getItem(STORE_SLUG_KEY) : null;
  const activeStore = stores.find((s: StoreInfo) => s.slug === activeSlug) || stores[0];

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  function switchStore(slug: string) {
    localStorage.setItem(STORE_SLUG_KEY, slug);
    setOpen(false);
    // Clear all cached data from previous tenant before reloading
    queryClient.clear();
    window.location.reload();
  }

  if (collapsed) {
    return (
      <div className="p-2 flex justify-center" title={activeStore?.name || 'Loja'}>
        <Store className="h-5 w-5 text-green-700" strokeWidth={1.6} />
      </div>
    );
  }

  return (
    <div className={compact ? 'relative' : 'relative px-4 py-2'} ref={ref}>
      <button
        onClick={() => stores.length > 1 && setOpen(!open)}
        className={`admin-surface flex items-center gap-2 rounded-pill border border-[var(--border)] text-sm text-[var(--text-soft)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-tint)] ${compact ? 'max-w-48 px-3 py-1.5 shadow-sm' : 'w-full px-3 py-2'}`}
      >
        <Store className="h-4 w-4 shrink-0 text-green-700" strokeWidth={1.6} />
        <span className="truncate">{activeStore?.name || FastShoppingBrand.name}</span>
        {stores.length > 1 && (
          <ChevronDown className={`ml-auto h-3 w-3 text-ink-400 transition-transform ${open ? 'rotate-180' : ''}`} strokeWidth={1.6} />
        )}
      </button>
      {open && stores.length > 1 && (
        <div className="admin-surface absolute left-0 right-0 z-50 mt-2 overflow-hidden rounded-lg border border-[var(--border)] shadow-lg">
          {stores.map((store: StoreInfo) => (
            <button
              key={store.slug}
              onClick={() => switchStore(store.slug)}
              className={`w-full text-left px-3 py-2 text-sm transition-colors ${
                store.slug === activeSlug
                  ? 'bg-green-50 text-green-700'
                  : 'text-ink-500 hover:bg-ink-50 hover:text-ink-950'
              }`}
            >
              {store.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
