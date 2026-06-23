import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getStoreSettings, updateStoreSettings, type StoreSettingsPayload } from '@/lib/api';

const payload: StoreSettingsPayload = {
  theme: {
    template: 'hangar',
    tokens: {
      paper: '#0F0F11',
      paper_2: '#17171A',
      card: '#202024',
      ink: '#E8E5DE',
      ink_2: '#B8B2A8',
      mute: '#7C7468',
      accent: '#C56A3A',
      accent_soft: '#F2D7C7',
      accent_ink: '#0F0F11',
      alert: '#F59E0B',
      radius: 18,
      paper_chroma: 0.04,
    },
    fonts: {
      display: 'Space Grotesk',
      body: 'Space Grotesk',
      mono: 'IBM Plex Mono',
    },
    wordmark: 'FAST SHOPPING',
    voice: 'comercial',
  },
  merch: {
    featured_categories: ['celulares'],
    proof_module: 'battery',
    urgency_rule: 'stock',
    payment_priority: ['pix', 'card', 'boleto'],
    whatsapp: { enabled: true, number: '+5511999999999' },
  },
};

describe('store settings API helpers', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('fastshopping_admin_token', 'token-123');
    localStorage.setItem('fastshopping_admin_store_slug', 'demo');
    vi.restoreAllMocks();
  });

  it('fetches store appearance settings by store id', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ data: { id: 'store-1', settings: payload } }),
    });
    vi.stubGlobal('fetch', fetchMock);

    await getStoreSettings('store-1');

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/admin/stores/store-1/settings',
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: 'Bearer token-123',
          'X-Store-Slug': 'demo',
          'X-Correlation-ID': expect.stringMatching(/^admin-[a-z0-9-]{8,}$/),
        }),
      }),
    );
  });

  it('patches store appearance settings by store id', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ data: { id: 'store-1', settings: payload } }),
    });
    vi.stubGlobal('fetch', fetchMock);

    await updateStoreSettings('store-1', payload);

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/admin/stores/store-1/settings',
      expect.objectContaining({
        method: 'PATCH',
        body: JSON.stringify(payload),
      }),
    );
  });
});
