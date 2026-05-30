import { describe, expect, it } from 'vitest';

import { friendlyAdminError } from '@/lib/friendly-errors';

describe('friendlyAdminError', () => {
  it('hides raw JSON and long technical messages', () => {
    expect(friendlyAdminError('{"detail":"trace"}', 'fallback')).toBe('fallback');
    expect(friendlyAdminError('x'.repeat(220), 'fallback')).toBe('fallback');
  });

  it('keeps short actionable messages', () => {
    expect(friendlyAdminError('Sem permissão', 'fallback')).toBe('Sem permissão');
  });
});
