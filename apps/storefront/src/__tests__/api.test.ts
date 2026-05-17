import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock fetch globally
const mockFetch = vi.fn();
global.fetch = mockFetch;

// We must import after setting up mocks
import { api } from '@/lib/api';

describe('api client', () => {
  beforeEach(() => {
    mockFetch.mockReset();
  });

  it('builds URL with query params for GET', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ data: [] }),
    });

    await api.get('/public/products', {
      featured: 'true',
      category_slug: 'iphone',
      page: '1',
    });

    const url = mockFetch.mock.calls[0][0] as string;
    const parsed = new URL(url, 'http://base');
    expect(parsed.searchParams.get('featured')).toBe('true');
    expect(parsed.searchParams.get('category_slug')).toBe('iphone');
    expect(parsed.searchParams.get('page')).toBe('1');
  });

  it('omits undefined params from query string', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ data: [] }),
    });

    await api.get('/public/products', {
      featured: 'true',
      q: undefined,
    });

    const url = mockFetch.mock.calls[0][0] as string;
    expect(url).not.toContain('q=');
    expect(url).toContain('featured=true');
  });

  it('throws on non-ok response', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 404,
      json: async () => ({ detail: 'Not found' }),
    });

    await expect(api.get('/public/products/nonexistent')).rejects.toThrow('Not found');
  });

  it('sends JSON body for POST', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ data: { id: 'abc' } }),
    });

    await api.post('/cart', { variant_id: 'v1', quantity: 2 });

    const call = mockFetch.mock.calls[0];
    expect(call[1].method).toBe('POST');
    expect(call[1].body).toBe(JSON.stringify({ variant_id: 'v1', quantity: 2 }));
  });
});
