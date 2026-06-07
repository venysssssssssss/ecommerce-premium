import { z } from 'zod';
import { digitsOnly } from './masks';

// Step 1 — Store data. Document/phone/address optional but validated when filled.
export const storeDataSchema = z.object({
  storeName: z.string().trim().min(3, 'Mínimo 3 caracteres').max(60, 'Máximo 60 caracteres'),
  document: z
    .string()
    .optional()
    .refine(
      (v) => !v || [11, 14].includes(digitsOnly(v).length),
      'CPF (11) ou CNPJ (14) inválido',
    ),
  phone: z
    .string()
    .optional()
    .refine((v) => !v || [10, 11].includes(digitsOnly(v).length), 'Telefone inválido'),
  cep: z
    .string()
    .optional()
    .refine((v) => !v || digitsOnly(v).length === 8, 'CEP inválido'),
  address: z.string().optional(),
});

export type StoreDataValues = z.infer<typeof storeDataSchema>;

// Step 4 — Quick product.
export const quickProductSchema = z.object({
  name: z.string().trim().min(2, 'Informe o nome do produto'),
  price: z
    .string()
    .refine((v) => Number(v) > 0, 'Preço deve ser maior que zero'),
  image: z.string().optional(),
  description: z.string().max(280, 'Máximo 280 caracteres').optional(),
});

export type QuickProductValues = z.infer<typeof quickProductSchema>;

/** Run a zod schema and return a field→message error map (empty if valid). */
export function collectErrors<T>(
  schema: z.ZodType<T>,
  values: unknown,
): Record<string, string> {
  const result = schema.safeParse(values);
  if (result.success) return {};
  const errors: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const key = String(issue.path[0] ?? '');
    if (key && !errors[key]) errors[key] = issue.message;
  }
  return errors;
}
