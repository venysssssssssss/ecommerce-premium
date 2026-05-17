import { describe, it, expect } from 'vitest';
import { z } from 'zod';

// ── Forgot password schema (duplicated from the page for testing) ────
const forgotSchema = z.object({
  email: z.string().email('Email inválido'),
});

// ── Login lockout logic (pure unit tests) ────────────────────

function computeLockoutState(failCount: number, lockUntilMs: number | null): {
  isLocked: boolean;
  shouldLock: boolean;
  message: string;
} {
  const now = Date.now();
  const isLocked = lockUntilMs !== null && now < lockUntilMs;

  return {
    isLocked,
    shouldLock: failCount >= 5,
    message: isLocked
      ? `Muitas tentativas. Tente novamente em ${Math.ceil(((lockUntilMs || 0) - now) / 1000)}s.`
      : '',
  };
}

describe('forgot password schema', () => {
  it('validates correct email', () => {
    expect(forgotSchema.safeParse({ email: 'user@example.com' }).success).toBe(true);
  });

  it('rejects empty email', () => {
    expect(forgotSchema.safeParse({ email: '' }).success).toBe(false);
  });

  it('rejects invalid email format', () => {
    expect(forgotSchema.safeParse({ email: 'notanemail' }).success).toBe(false);
  });

  it('rejects email without domain', () => {
    expect(forgotSchema.safeParse({ email: 'user@' }).success).toBe(false);
  });
});

describe('login lockout logic', () => {
  it('is not locked with 0 failures', () => {
    const state = computeLockoutState(0, null);
    expect(state.isLocked).toBe(false);
    expect(state.shouldLock).toBe(false);
  });

  it('is not locked with 4 failures', () => {
    const state = computeLockoutState(4, null);
    expect(state.isLocked).toBe(false);
    expect(state.shouldLock).toBe(false);
  });

  it('should lock at 5 failures', () => {
    const state = computeLockoutState(5, null);
    expect(state.shouldLock).toBe(true);
  });

  it('is locked when lockUntil is in the future', () => {
    const future = Date.now() + 30000;
    const state = computeLockoutState(5, future);
    expect(state.isLocked).toBe(true);
    expect(state.message).toContain('Muitas tentativas');
  });

  it('is not locked when lockUntil is in the past', () => {
    const past = Date.now() - 1000;
    const state = computeLockoutState(5, past);
    expect(state.isLocked).toBe(false);
  });

  it('should lock at 10 failures too', () => {
    const state = computeLockoutState(10, null);
    expect(state.shouldLock).toBe(true);
  });
});
