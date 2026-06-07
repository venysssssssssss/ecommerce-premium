import { z } from 'zod';

// ── Product Schemas ──────────────────────────────────────────

export const productVariantSchema = z.object({
  id: z.string().optional(),
  sku: z.string().min(1, 'SKU é obrigatório').max(50),
  name: z.string().min(1, 'Nome da variante é obrigatório').max(200),
  color: z.string().max(50).optional().default(''),
  storage: z.string().max(50).optional().default(''),
  price: z.coerce.number().min(0.01, 'Preço deve ser maior que zero'),
  promotional_price: z.coerce.number().min(0).optional().default(0),
  initial_stock: z.coerce.number().int().min(0).optional().default(0),
  condition: z.string().optional().default('new'),
});

export const productSeoSchema = z.object({
  meta_title: z.string().max(70).optional().default(''),
  meta_description: z.string().max(160).optional().default(''),
  meta_keywords: z.string().max(255).optional().default(''),
});

export const productFormSchema = z.object({
  name: z.string().min(1, 'Nome é obrigatório').max(255),
  slug: z.string().max(255).optional().default(''),
  status: z.enum(['draft', 'published', 'archived']).optional().default('published'),
  // The select offers an empty "Nenhuma" option; treat "" as no selection
  // instead of letting it fail the uuid check (which blocked submit silently).
  category_id: z.preprocess(
    (v) => (v === '' ? null : v),
    z.string().uuid('Categoria inválida').nullable().optional(),
  ),
  brand_id: z.preprocess(
    (v) => (v === '' ? null : v),
    z.string().uuid('Marca inválida').nullable().optional(),
  ),
  short_description: z.string().max(500).optional().default(''),
  description: z.string().max(10000).optional().default(''),
  tags: z.string().max(500).optional().default(''),
  warranty: z.string().max(255).optional().default(''),
  model_compatible: z.string().max(255).optional().default(''),
  material: z.string().max(100).optional().default(''),
  protection_type: z.string().max(100).optional().default(''),
  accessories_included: z.string().max(500).optional().default(''),
  min_stock: z.coerce.number().int().min(0).optional().default(0),
  variants: z.array(productVariantSchema).min(1, 'Adicione pelo menos 1 variante'),
  seo: productSeoSchema.optional().default({}),
});

export type ProductFormValues = z.infer<typeof productFormSchema>;

// ── Category Schemas ─────────────────────────────────────────

export const categoryFormSchema = z.object({
  name: z.string().min(1, 'Nome é obrigatório').max(255),
  slug: z.string().max(255).optional().default(''),
  parent_id: z.string().uuid().nullable().optional().default(null),
  image_url: z.string().url('URL inválida').or(z.literal('')).optional().default(''),
  seo_title: z.string().max(255).optional().default(''),
  seo_description: z.string().max(500).optional().default(''),
  sort_order: z.coerce.number().int().min(0).optional().default(0),
  is_active: z.boolean().optional().default(true),
});

export type CategoryFormValues = z.infer<typeof categoryFormSchema>;

// ── Brand Schemas ────────────────────────────────────────────

export const brandFormSchema = z.object({
  name: z.string().min(1, 'Nome é obrigatório').max(255),
  slug: z.string().max(255).optional().default(''),
  description: z.string().max(1000).optional().default(''),
  is_active: z.boolean().optional().default(true),
});

export type BrandFormValues = z.infer<typeof brandFormSchema>;

// ── Promotion Schemas ────────────────────────────────────────

export const promotionFormSchema = z.object({
  name: z.string().min(1, 'Nome é obrigatório').max(255),
  type: z.enum(['percentage_discount', 'fixed_discount', 'free_shipping', 'buy_x_get_y']),
  discount_value: z.coerce.number().min(0, 'Valor deve ser ≥ 0'),
  coupon_code: z.string().max(50).optional().default(''),
  starts_at: z.string().optional().nullable(),
  ends_at: z.string().optional().nullable(),
  min_cart_total: z.coerce.number().min(0).optional().default(0),
  usage_limit_total: z.coerce.number().int().min(0).optional().nullable(),
  priority: z.coerce.number().int().min(0).optional().default(0),
  is_active: z.boolean().optional().default(true),
  stackable: z.boolean().optional().default(false),
  eligible_product_ids: z.array(z.string()).optional().default([]),
  eligible_category_ids: z.array(z.string()).optional().default([]),
  eligible_brand_ids: z.array(z.string()).optional().default([]),
});

export type PromotionFormValues = z.infer<typeof promotionFormSchema>;

// ── Coupon Schemas ───────────────────────────────────────────

export const couponFormSchema = z.object({
  code: z.string().min(1, 'Código é obrigatório').max(50).toUpperCase(),
  type: z.enum(['percentage_discount', 'fixed_discount', 'free_shipping']),
  discount_value: z.coerce.number().min(0, 'Valor deve ser ≥ 0'),
  min_cart_total: z.coerce.number().min(0).optional().default(0),
  usage_limit_total: z.coerce.number().int().min(0).optional().nullable(),
  usage_limit_per_user: z.coerce.number().int().min(0).optional().nullable(),
  starts_at: z.string().optional().nullable(),
  ends_at: z.string().optional().nullable(),
  is_active: z.boolean().optional().default(true),
  promotion_id: z.string().uuid().nullable().optional().default(null),
});

export type CouponFormValues = z.infer<typeof couponFormSchema>;

// ── Inventory Schemas ────────────────────────────────────────

export const inventoryAdjustmentSchema = z.object({
  variant_id: z.string().uuid('Variante inválida'),
  quantity: z.coerce.number().int().min(-999999).max(999999),
  reason: z.enum(['manual_entry', 'manual_exit', 'correction', 'return', 'loss', 'damage']),
  notes: z.string().max(500).optional().default(''),
});

export type InventoryAdjustmentValues = z.infer<typeof inventoryAdjustmentSchema>;

// ── Order Status Schemas ─────────────────────────────────────

export const orderStatusSchema = z.object({
  status: z.enum([
    'pending_payment', 'payment_under_review', 'paid', 'confirmed',
    'picking', 'ready_for_pickup', 'shipped', 'out_for_delivery',
    'delivered', 'canceled', 'refunded', 'return_requested', 'returned', 'failed',
  ]),
  reason: z.string().max(500).optional().default(''),
  note: z.string().max(1000).optional().default(''),
});

// ── Refund Schemas ───────────────────────────────────────────

export const refundFormSchema = z.object({
  amount: z.coerce.number().min(0.01, 'Valor deve ser maior que zero'),
  reason: z.string().min(1, 'Motivo é obrigatório').max(500),
});

export type RefundFormValues = z.infer<typeof refundFormSchema>;

// ── Settings Schemas ─────────────────────────────────────────

export const storeSettingsSchema = z.object({
  store_name: z.string().min(1).max(255),
  currency: z.enum(['BRL', 'USD', 'EUR']),
  timezone: z.string().min(1),
});

export const paymentSettingsSchema = z.object({
  pix_key: z.string().max(255).optional().default(''),
  pix_key_type: z.enum(['cpf', 'cnpj', 'email', 'phone', 'random']).optional().default('random'),
  card_gateway_enabled: z.boolean().optional().default(false),
  card_gateway_api_key: z.string().max(255).optional().default(''),
  simulation_mode: z.boolean().optional().default(true),
});

export const shippingSettingsSchema = z.object({
  default_shipping_cost: z.coerce.number().min(0).optional().default(0),
  free_shipping_min_total: z.coerce.number().min(0).optional().default(0),
  shipping_zones: z.string().max(2000).optional().default(''),
});

export const emailSettingsSchema = z.object({
  smtp_host: z.string().max(255).optional().default(''),
  smtp_port: z.coerce.number().int().min(1).max(65535).optional().default(587),
  smtp_user: z.string().max(255).optional().default(''),
  smtp_password: z.string().max(255).optional().default(''),
  smtp_from_email: z.string().email().optional().or(z.literal('')).default(''),
  smtp_from_name: z.string().max(255).optional().default(''),
});

export const integrationsSettingsSchema = z.object({
  meta_pixel_id: z.string().max(50).optional().default(''),
  ga4_measurement_id: z.string().max(50).optional().default(''),
  meta_pixel_enabled: z.boolean().optional().default(false),
  ga4_enabled: z.boolean().optional().default(false),
});

// ── User Schemas ─────────────────────────────────────────────

export const inviteUserSchema = z.object({
  email: z.string().email('Email inválido'),
  role: z.enum(['owner', 'manager', 'viewer']),
  store_ids: z.array(z.string().uuid()).optional().default([]),
});

export type InviteUserValues = z.infer<typeof inviteUserSchema>;

// ── Auth Schemas ─────────────────────────────────────────────

export const loginFormSchema = z.object({
  email: z.string().email('Email inválido'),
  password: z.string().min(6, 'Senha deve ter no mínimo 6 caracteres'),
});

export type LoginFormValues = z.infer<typeof loginFormSchema>;

export const registerFormSchema = z.object({
  name: z.string().min(3, 'Nome deve ter no mínimo 3 caracteres').max(100),
  email: z.string().email('Email inválido'),
  password: z.string().min(8, 'Senha deve ter no mínimo 8 caracteres'),
  store_name: z.string().min(3, 'Nome da loja deve ter no mínimo 3 caracteres').max(60),
  store_slug: z.string().max(60).optional().default(''),
  termsAccepted: z.literal(true, {
    errorMap: () => ({ message: 'Você deve aceitar os termos de uso' }),
  }),
});

export type RegisterFormValues = z.infer<typeof registerFormSchema>;

// ── Review Moderation Schemas ────────────────────────────────

export const reviewModerationSchema = z.object({
  status: z.enum(['approved', 'rejected']),
  response: z.string().max(1000).optional().default(''),
});

export type ReviewModerationValues = z.infer<typeof reviewModerationSchema>;
