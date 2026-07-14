'use client';

import { useState, useRef, useEffect } from 'react';
import { Store, ChevronDown, Plus, Loader2 } from 'lucide-react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/lib/auth';
import { api } from '@/lib/api';
import { FastShoppingBrand } from '@fastshopping/ui';

interface StoreSwitcherProps {
  collapsed?: boolean;
  compact?: boolean;
}

interface StoreInfo {
  id: string;
  tenant_id?: string;
  name: string;
  slug: string;
}

const STORE_SLUG_KEY = 'fastshopping_admin_store_slug';

interface TenantUsage {
  usage: { stores: number };
  limits: { max_stores: number };
}

function canCreateStore(tenant?: TenantUsage): boolean {
  if (!tenant) return false;
  const maxStores = Number(tenant.limits.max_stores ?? 0);
  return maxStores < 0 || tenant.usage.stores < maxStores;
}

export function StoreSwitcher({ collapsed = false, compact = false }: StoreSwitcherProps) {
  const { user, refreshSession } = useAuth();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [storeName, setStoreName] = useState('');
  const [createError, setCreateError] = useState('');
  const ref = useRef<HTMLDivElement>(null);

  const cachedStores: StoreInfo[] = (user as { stores?: StoreInfo[] } & typeof user)?.stores || [];
  const storesQuery = useQuery<{ data: StoreInfo[] }>({
    queryKey: ['admin', 'stores', 'switcher'],
    queryFn: () => api.get('/admin/stores'),
    enabled: !!user,
    staleTime: 30_000,
  });
  const tenantQuery = useQuery<{ data: TenantUsage }>({
    queryKey: ['admin', 'tenant', 'store-switcher'],
    queryFn: () => api.get('/admin/tenant'),
    enabled: !!user,
    staleTime: 30_000,
  });

  const stores: StoreInfo[] = storesQuery.data?.data || cachedStores;
  const maxStores = tenantQuery.data?.data?.limits.max_stores;
  const displayedStores = maxStores != null && maxStores >= 0
    ? stores.slice(0, maxStores)
    : stores;
  const activeSlug = typeof window !== 'undefined' ? localStorage.getItem(STORE_SLUG_KEY) : null;
  const activeStore = displayedStores.find((s: StoreInfo) => s.slug === activeSlug) || displayedStores[0] || stores[0];
  const createAllowed = canCreateStore(tenantQuery.data?.data);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  useEffect(() => {
    if (!activeStore || typeof window === 'undefined') return;
    if (activeSlug !== activeStore.slug) {
      localStorage.setItem(STORE_SLUG_KEY, activeStore.slug);
    }
  }, [activeSlug, activeStore]);

  function switchStore(slug: string) {
    localStorage.setItem(STORE_SLUG_KEY, slug);
    setOpen(false);
    // Clear all cached data from previous tenant before reloading
    queryClient.clear();
    window.location.reload();
  }

  const createStore = useMutation<{ data: StoreInfo }, Error, { name: string }>({
    mutationFn: (body) => api.post('/admin/stores', body),
    onSuccess: async (res) => {
      localStorage.setItem(STORE_SLUG_KEY, res.data.slug);
      setStoreName('');
      setCreateError('');
      setCreating(false);
      await Promise.all([
        storesQuery.refetch(),
        tenantQuery.refetch(),
        refreshSession().catch(() => undefined),
      ]);
      queryClient.clear();
      window.location.reload();
    },
    onError: (err) => setCreateError(err.message || 'Erro ao criar loja'),
  });

  function handleCreateStore() {
    const name = storeName.trim();
    if (name.length < 3) {
      setCreateError('Nome da loja deve ter no mínimo 3 caracteres');
      return;
    }
    setCreateError('');
    createStore.mutate({ name });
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
        onClick={() => (displayedStores.length > 1 || createAllowed) && setOpen(!open)}
        className={`admin-surface flex items-center gap-2 rounded-pill border border-[var(--border)] text-sm text-[var(--text-soft)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-tint)] ${compact ? 'max-w-48 px-3 py-1.5 shadow-sm' : 'w-full px-3 py-2'}`}
        aria-label="Selecionar loja"
      >
        <Store className="h-4 w-4 shrink-0 text-green-700" strokeWidth={1.6} />
        <span className="truncate">{activeStore?.name || FastShoppingBrand.name}</span>
        {(displayedStores.length > 1 || createAllowed) && (
          <ChevronDown className={`ml-auto h-3 w-3 text-ink-400 transition-transform ${open ? 'rotate-180' : ''}`} strokeWidth={1.6} />
        )}
      </button>
      {open && (displayedStores.length > 1 || createAllowed) && (
        <div className="admin-surface absolute left-0 right-0 z-50 mt-2 overflow-hidden rounded-lg border border-[var(--border)] shadow-lg">
          {displayedStores.map((store: StoreInfo) => (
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
          <div className="border-t border-[var(--border)] p-3">
            {createAllowed ? (
              creating ? (
                <div className="space-y-2">
                  <input
                    className="input-admin w-full text-sm"
                    value={storeName}
                    onChange={(event) => setStoreName(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') handleCreateStore();
                      if (event.key === 'Escape') setCreating(false);
                    }}
                    placeholder="Nome da nova loja"
                    autoFocus
                  />
                  {createError && <p className="text-xs font-medium text-[var(--danger)]">{createError}</p>}
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={handleCreateStore}
                      disabled={createStore.isPending}
                      className="inline-flex min-h-9 flex-1 items-center justify-center gap-1 rounded-lg bg-accent px-3 text-xs font-semibold text-ink-950 disabled:opacity-50"
                    >
                      {createStore.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      Criar
                    </button>
                    <button
                      type="button"
                      onClick={() => setCreating(false)}
                      className="min-h-9 rounded-lg border border-[var(--border)] px-3 text-xs font-semibold text-[var(--text-soft)]"
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setCreating(true)}
                  className="flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-[var(--border-strong)] px-3 py-2 text-xs font-semibold text-[var(--text)] transition-colors hover:bg-[var(--bg-tint)]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Nova loja
                </button>
              )
            ) : (
              <p className="text-xs leading-snug text-[var(--text-faint)]">
                Limite de {maxStores ?? 1} loja(s) do plano atingido.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
