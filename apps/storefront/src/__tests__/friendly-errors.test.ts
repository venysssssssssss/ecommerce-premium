import { describe, expect, it } from 'vitest';

import { friendlyCommerceError } from '@/lib/friendly-errors';

describe('friendlyCommerceError', () => {
  it('translates cart and payment technical errors into customer actions', () => {
    expect(friendlyCommerceError('Cart not found', 'fallback')).toContain('carrinho expirou');
    expect(friendlyCommerceError('Payment provider error', 'fallback')).toContain('Nenhum pedido duplicado');
  });

  it('keeps short business errors and hides noisy long messages', () => {
    expect(friendlyCommerceError('Cupom expirado', 'fallback')).toBe('Cupom expirado');
    expect(friendlyCommerceError('x'.repeat(220), 'fallback')).toBe('fallback');
  });
});
