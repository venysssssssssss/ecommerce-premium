import { describe, expect, it } from 'vitest';
import {
  EMAIL_RE, scorePassword, loginSchema, registerSchema, forgotSchema, resetSchema,
} from '../validation';

describe('EMAIL_RE', () => {
  it('accepts valid emails', () => {
    expect(EMAIL_RE.test('ana@fast.com.br')).toBe(true);
    expect(EMAIL_RE.test('a.b+c@x.io')).toBe(true);
  });
  it('rejects invalid emails', () => {
    expect(EMAIL_RE.test('nope')).toBe(false);
    expect(EMAIL_RE.test('a@b')).toBe(false);
    expect(EMAIL_RE.test('a @b.com')).toBe(false);
  });
});

describe('scorePassword', () => {
  it('is 0 for empty', () => expect(scorePassword('')).toBe(0));
  it('grows with length/variety', () => {
    expect(scorePassword('abc')).toBe(0);
    expect(scorePassword('abcdefgh')).toBe(1); // length>=8
    expect(scorePassword('Abcdefg1')).toBe(3); // 8+, case, digit
    expect(scorePassword('Abcdefghijk1!')).toBe(4); // capped
  });
  it('caps at 4', () => expect(scorePassword('Abcdefghijklmn1!@#')).toBe(4));
});

describe('zod schemas', () => {
  it('loginSchema', () => {
    expect(loginSchema.safeParse({ email: 'a@b.com', password: '123456' }).success).toBe(true);
    expect(loginSchema.safeParse({ email: 'x', password: '1' }).success).toBe(false);
  });
  it('registerSchema enforces match + strength', () => {
    expect(registerSchema.safeParse({ name: 'Ana', email: 'a@b.com', password: 'Abcdef12', confirm: 'Abcdef12' }).success).toBe(true);
    expect(registerSchema.safeParse({ name: 'Ana', email: 'a@b.com', password: 'Abcdef12', confirm: 'nope' }).success).toBe(false);
    expect(registerSchema.safeParse({ name: 'A', email: 'a@b.com', password: 'Abcdef12', confirm: 'Abcdef12' }).success).toBe(false);
  });
  it('forgotSchema + resetSchema', () => {
    expect(forgotSchema.safeParse({ email: 'a@b.com' }).success).toBe(true);
    expect(resetSchema.safeParse({ password: 'Abcdef12', confirm: 'Abcdef12' }).success).toBe(true);
    expect(resetSchema.safeParse({ password: 'Abcdef12', confirm: 'x' }).success).toBe(false);
  });
});
