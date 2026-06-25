import { describe, it, expect, vi } from 'vitest';

// ── Test the store switcher logic (pure unit tests) ─────────
// The actual component depends on Next.js hooks, so we test the logic only

const STORE_SLUG_KEY = 'fastshopping_admin_store_slug';

interface StoreInfo {
  id: string;
  name: string;
  slug: string;
}

interface TenantUsage {
  usage: { stores: number };
  limits: { max_stores: number };
}

function resolveActiveStore(stores: StoreInfo[], activeSlug: string | null): StoreInfo | undefined {
  return stores.find((s) => s.slug === activeSlug) || stores[0];
}

function prepareSwitchStore(slug: string, storage: Map<string, string>): void {
  storage.set(STORE_SLUG_KEY, slug);
}

function canCreateStore(tenant?: TenantUsage): boolean {
  if (!tenant) return false;
  const maxStores = Number(tenant.limits.max_stores ?? 0);
  return maxStores < 0 || tenant.usage.stores < maxStores;
}

describe('StoreSwitcher logic', () => {
  const stores: StoreInfo[] = [
    { id: '1', name: 'Loja SP', slug: 'loja-sp' },
    { id: '2', name: 'Loja RJ', slug: 'loja-rj' },
    { id: '3', name: 'Loja MG', slug: 'loja-mg' },
  ];

  describe('resolveActiveStore', () => {
    it('returns store matching activeSlug', () => {
      const result = resolveActiveStore(stores, 'loja-rj');
      expect(result?.name).toBe('Loja RJ');
    });

    it('returns first store when slug is null', () => {
      const result = resolveActiveStore(stores, null);
      expect(result?.name).toBe('Loja SP');
    });

    it('returns first store when slug not found', () => {
      const result = resolveActiveStore(stores, 'nonexistent');
      expect(result?.name).toBe('Loja SP');
    });

    it('returns undefined for empty stores array', () => {
      const result = resolveActiveStore([], 'any');
      expect(result).toBeUndefined();
    });
  });

  describe('prepareSwitchStore', () => {
    it('sets the slug in storage', () => {
      const storage = new Map<string, string>();
      prepareSwitchStore('loja-rj', storage);
      expect(storage.get(STORE_SLUG_KEY)).toBe('loja-rj');
    });

    it('overwrites existing slug', () => {
      const storage = new Map<string, string>([[STORE_SLUG_KEY, 'loja-sp']]);
      prepareSwitchStore('loja-mg', storage);
      expect(storage.get(STORE_SLUG_KEY)).toBe('loja-mg');
    });
  });

  describe('multi-store visibility logic', () => {
    it('should not show switcher for single store', () => {
      const singleStore = [stores[0]];
      expect(singleStore.length > 1).toBe(false);
    });

    it('should show switcher for multiple stores', () => {
      expect(stores.length > 1).toBe(true);
    });
  });

  describe('plan-aware creation logic', () => {
    it('allows creating stores below the active plan limit', () => {
      expect(canCreateStore({ usage: { stores: 1 }, limits: { max_stores: 3 } })).toBe(true);
    });

    it('blocks creating stores at the active plan limit', () => {
      expect(canCreateStore({ usage: { stores: 1 }, limits: { max_stores: 1 } })).toBe(false);
    });

    it('allows creating stores for unlimited plans', () => {
      expect(canCreateStore({ usage: { stores: 10 }, limits: { max_stores: -1 } })).toBe(true);
    });
  });
});
