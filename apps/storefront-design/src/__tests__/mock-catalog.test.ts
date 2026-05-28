import { describe, expect, it } from 'vitest';
import { getFeaturedProducts, getProductBySlug, listProducts, lookupAddressByZipCode } from '@/mocks/catalog';

describe('mock catalog helpers', () => {
  it('filters category and paginates products', () => {
    const response = listProducts({ category: 'celulares', per_page: 1, page: 1 });

    expect(response.data).toHaveLength(1);
    expect(response.meta.total).toBeGreaterThan(0);
    expect(response.data[0]?.category?.slug).toBe('celulares');
  });

  it('returns featured products for the home showcase', () => {
    expect(getFeaturedProducts().length).toBeGreaterThan(0);
  });

  it('returns a product by slug for detail pages and metadata', () => {
    const product = getProductBySlug('iphone-15-pro-max-seminovo');

    expect(product?.name).toContain('iPhone 15 Pro Max');
  });

  it('provides local demo zip code lookup data', () => {
    const address = lookupAddressByZipCode('01001000');

    expect(address?.city).toBe('São Paulo');
    expect(address?.state).toBe('SP');
  });
});
