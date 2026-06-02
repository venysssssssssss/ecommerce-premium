'use client';

import { useState, useRef, useEffect } from 'react';
import { Store, ChevronDown } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/lib/auth';
import { FastShoppingBrand } from '@fastshopping/ui';

interface StoreSwitcherProps {
  collapsed?: boolean;
}

interface StoreInfo {
  id: string;
  name: string;
  slug: string;
}

const STORE_SLUG_KEY = 'thuram_admin_store_slug';

export function StoreSwitcher({ collapsed = false }: StoreSwitcherProps) {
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
        <Store className="h-5 w-5 text-gold" />
      </div>
    );
  }

  return (
    <div className="px-4 py-2" ref={ref}>
      <button
        onClick={() => stores.length > 1 && setOpen(!open)}
        className="flex items-center gap-2 text-sm text-[#F5F5F5] w-full hover:bg-[#242424] rounded-lg px-2 py-1.5 transition-colors"
      >
        <Store className="h-4 w-4 text-gold shrink-0" />
        <span className="truncate">{activeStore?.name || FastShoppingBrand.name}</span>
        {stores.length > 1 && (
          <ChevronDown className={`h-3 w-3 ml-auto text-[#A0A0A0] transition-transform ${open ? 'rotate-180' : ''}`} />
        )}
      </button>
      {open && stores.length > 1 && (
        <div className="mt-1 bg-[#1A1A1A] border border-[#2E2E2E] rounded-lg overflow-hidden shadow-lg">
          {stores.map((store: StoreInfo) => (
            <button
              key={store.slug}
              onClick={() => switchStore(store.slug)}
              className={`w-full text-left px-3 py-2 text-sm transition-colors ${
                store.slug === activeSlug
                  ? 'bg-gold/10 text-gold'
                  : 'text-[#A0A0A0] hover:bg-[#242424] hover:text-[#F5F5F5]'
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
