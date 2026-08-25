// ─── Store config resolver — server-side ───
// Fetches tenant config from API, falls back to fixtures in dev mode
// Uses Next.js unstable_cache for 60s TTL

import { unstable_cache } from 'next/cache';
import type { StoreConfig, ThemePreset } from '@fastshopping/ui';
import { PRESETS, EDITORIAL } from '@fastshopping/ui';

// Mock fixtures for dev (until Fase B delivers the API)
import fixtureFastShopping from './themes/__fixtures__/fast-shopping.json';

const API_BASE = process.env.API_INTERNAL_URL || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api/v1';

const FIXTURES: Record<string, StoreConfig> = {
  'fast-shopping': fixtureFastShopping as StoreConfig,
};

// ─── Resolve store slug from hostname ───
function defaultStoreSlug(): string {
  return process.env.NEXT_PUBLIC_STORE_SLUG || process.env.STORE_SLUG || 'fast-shopping';
}

function resolveSlugFromHost(host: string): string {
  const hostname = host.split(':', 1)[0].trim().toLowerCase();
  if (!hostname || hostname === 'localhost' || hostname === '127.0.0.1') {
    return defaultStoreSlug();
  }

  // Strip the .localhost suffix so tenant preview URLs like
  // demo-bossa-presentes.localhost resolve to their store slug.
  const bare = hostname.replace(/\.localhost$/, '');

  const parts = bare.split('.');
  if (parts.length >= 3) {
    return parts[0]; // subdomain of a real domain
  }
  if (parts.length === 1) {
    return parts[0]; // <slug>.localhost or bare hostname
  }

  return hostname; // apex/other domains: use as-is
}

function looksLikeHost(value: string): boolean {
  return value.includes('.') || value.includes(':') || value === 'localhost' || value === '127.0.0.1';
}

// ─── Fetch config from API ───
async function fetchStoreConfig(slug: string): Promise<StoreConfig | null> {
  try {
    const res = await fetch(
      `${API_BASE}/public/storefront/config?store=${slug}`,
      { next: { revalidate: 60 } }
    );
    if (!res.ok) return null;
    return (await res.json()) as StoreConfig;
  } catch {
    return null;
  }
}

// ─── Build config from preset (when API returns theme.template but no full config) ───
function resolvePreset(config: StoreConfig): StoreConfig {
  const presetName = config.theme.template;
  const preset = PRESETS[presetName];
  if (preset && presetName !== 'custom') {
    // Merge: preset provides defaults, config overrides
    return {
      ...config,
      theme: {
        ...preset,
        ...config.theme,
        tokens: { ...preset.tokens, ...config.theme.tokens },
        fonts: { ...preset.fonts, ...config.theme.fonts },
      },
    };
  }
  return config;
}

// ─── Default fallback config ───
function defaultConfig(): StoreConfig {
  return {
    theme: EDITORIAL,
    merch: {
      featured_categories: [],
      proof_module: 'battery',
      urgency_rule: 'stock',
      payment_priority: ['pix', 'card', 'boleto'],
      whatsapp: { enabled: false, number: '' },
    },
    store: {
      name: 'Store',
      slug: defaultStoreSlug(),
      currency: 'BRL',
      timezone: 'America/Sao_Paulo',
    },
  };
}

// ─── Main resolver (cached 60s) ───
async function _resolveStoreConfig(slugOrHost: string): Promise<StoreConfig> {
  const slug = looksLikeHost(slugOrHost)
    ? resolveSlugFromHost(slugOrHost)
    : slugOrHost;

  // 1. Try API
  const apiConfig = await fetchStoreConfig(slug);
  if (apiConfig) return resolvePreset(apiConfig);

  // 2. Try fixture (dev mode)
  const fixture = FIXTURES[slug];
  if (fixture) return resolvePreset(fixture);

  // 3. Fallback
  return defaultConfig();
}

export const resolveStoreConfig = unstable_cache(
  _resolveStoreConfig,
  ['store-config'],
  { revalidate: 60 }
);

// ─── Re-export types ───
export type { StoreConfig, ThemePreset, MerchConfig } from '@fastshopping/ui';
