import { describe, it, expect } from 'vitest';
import { formatPrice } from '@/lib/format';

describe('formatPrice', () => {
  it('formats integer as BRL currency', () => {
    expect(formatPrice(100)).toBe('R$ 100,00');
  });

  it('formats decimal with 2 fraction digits', () => {
    expect(formatPrice(1234.56)).toBe('R$ 1.234,56');
  });

  it('formats zero correctly', () => {
    expect(formatPrice(0)).toBe('R$ 0,00');
  });

  it('formats large numbers with thousand separators', () => {
    expect(formatPrice(1000000)).toBe('R$ 1.000.000,00');
  });

  it('formats fractional values', () => {
    expect(formatPrice(0.5)).toBe('R$ 0,50');
  });
});
