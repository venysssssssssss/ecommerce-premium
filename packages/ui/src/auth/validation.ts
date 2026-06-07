import { z } from 'zod';

/** Pragmatic email regex (matches the login template). */
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Password strength score 0–4 (pure — exported for unit tests).
 * Mirrors the template `scorePassword`.
 */
export function scorePassword(pw: string): number {
  if (!pw) return 0;
  let s = 0;
  if (pw.length >= 8) s++;
  if (pw.length >= 12) s++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) s++;
  if (/\d/.test(pw)) s++;
  if (/[^A-Za-z0-9]/.test(pw)) s++;
  return Math.min(4, s);
}

export interface StrengthLevel {
  lvl: string;
  color: string;
  hint: string;
}

/** Strength meter copy/colors indexed by score (0–4). */
export const STRENGTH: StrengthLevel[] = [
  { lvl: '', color: 'var(--auth-border)', hint: '' },
  { lvl: 'Fraca', color: '#E0564A', hint: 'Use 8+ caracteres' },
  { lvl: 'Razoável', color: '#E0A23A', hint: 'Adicione números' },
  { lvl: 'Boa', color: '#5BC98A', hint: 'Quase lá' },
  { lvl: 'Forte', color: 'var(--green-600)', hint: 'Senha excelente' },
];

// ── Shared Zod schemas (DRY across admin + storefront) ──────────

export const loginSchema = z.object({
  email: z.string().email('Email inválido'),
  password: z.string().min(6, 'Senha deve ter no mínimo 6 caracteres'),
});

export const registerSchema = z
  .object({
    name: z.string().min(2, 'Informe seu nome'),
    email: z.string().email('Email inválido'),
    password: z
      .string()
      .min(8, 'Senha deve ter no mínimo 8 caracteres')
      .refine((pw) => scorePassword(pw) >= 2, 'Senha muito fraca'),
    confirm: z.string(),
  })
  .refine((d) => d.password === d.confirm, {
    message: 'As senhas não conferem',
    path: ['confirm'],
  });

export const forgotSchema = z.object({
  email: z.string().email('Email inválido'),
});

export const resetSchema = z
  .object({
    password: z
      .string()
      .min(8, 'Senha deve ter no mínimo 8 caracteres')
      .refine((pw) => scorePassword(pw) >= 2, 'Senha muito fraca'),
    confirm: z.string(),
  })
  .refine((d) => d.password === d.confirm, {
    message: 'As senhas não conferem',
    path: ['confirm'],
  });

export type LoginValues = z.infer<typeof loginSchema>;
export type RegisterValues = z.infer<typeof registerSchema>;
export type ForgotValues = z.infer<typeof forgotSchema>;
export type ResetValues = z.infer<typeof resetSchema>;
