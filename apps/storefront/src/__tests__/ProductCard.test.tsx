import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ProductCard } from '@/components/products/ProductCard';

const baseProduct = {
  id: 'prod-1',
  name: 'iPhone 15 Pro Max',
  slug: 'iphone-15-pro-max',
  min_price: 4599.0,
  min_promotional_price: null as number | null,
  total_stock: 5,
  images: [{ id: 'img-1', url: 'https://example.com/phone.jpg', alt_text: 'iPhone', sort_order: 1, is_primary: true }],
  brand: { id: 'br-1', name: 'Apple', slug: 'apple', description: undefined, logo_url: undefined, is_active: true },
  category: { id: 'cat-1', name: 'Celulares', slug: 'celulares', description: undefined, image_url: undefined, parent_id: null, sort_order: 1, seo_title: undefined, seo_description: undefined },
  variants: [
    {
      id: 'var-1',
      sku: 'IP15PM',
      name: 'Standard',
      color: 'Preto',
      storage: '256GB',
      ram: '8GB',
      condition: 'new' as any,
      price: 4599.0,
      promotional_price: null,
      weight_grams: 200,
      is_active: true,
    }
  ],
};

describe('ProductCard', () => {
  it('renders product name', () => {
    render(<ProductCard product={baseProduct} />);
    expect(screen.getByText('iPhone 15 Pro Max')).toBeDefined();
  });

  it('renders brand name', () => {
    render(<ProductCard product={baseProduct} />);
    expect(screen.getByText('Apple')).toBeDefined();
  });

  it('renders price formatted', () => {
    render(<ProductCard product={baseProduct} />);
    // R$ 4.599,00
    expect(screen.getByText(/R\$\s+4/)).toBeDefined();
  });

  it('shows promotional price when lower than min_price', () => {
    const promoProduct = { ...baseProduct, min_promotional_price: 3999.0 };
    render(<ProductCard product={promoProduct} />);
    // Should show both prices (promo + strikethrough)
    const prices = screen.getAllByText(/^R\$/);
    expect(prices.length).toBeGreaterThanOrEqual(2);
  });

  it('shows unavailable overlay when stock is zero', () => {
    render(<ProductCard product={{ ...baseProduct, total_stock: 0 }} />);
    expect(screen.getByText('Indisponível')).toBeDefined();
  });

  it('links to product detail page', () => {
    render(<ProductCard product={baseProduct} />);
    const link = screen.getByRole('link');
    expect(link.getAttribute('href')).toBe('/produtos/iphone-15-pro-max');
  });
});
