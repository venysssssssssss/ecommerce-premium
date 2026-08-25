import { describe, it, expect } from 'vitest';
import { formatPrice } from '@/lib/format';

// Intl currency output uses NBSP after the "R$" symbol (typographically
// canonical). Normalize for readable assertions.
const nbsp = /\u00A0/g;

describe('formatPrice', () => {
  it('formats integer as BRL currency', () => {
    expect(formatPrice(100).replace(nbsp, ' ')).toBe('R$ 100,00');
  });

  it('formats decimal with 2 fraction digits', () => {
    expect(formatPrice(1234.56).replace(nbsp, ' ')).toBe('R$ 1.234,56');
  });

  it('formats zero correctly', () => {
    expect(formatPrice(0).replace(nbsp, ' ')).toBe('R$ 0,00');
  });

  it('formats large numbers with thousand separators', () => {
    expect(formatPrice(1000000).replace(nbsp, ' ')).toBe('R$ 1.000.000,00');
  });

  it('formats fractional values', () => {
    expect(formatPrice(0.5).replace(nbsp, ' ')).toBe('R$ 0,50');
  });
});
