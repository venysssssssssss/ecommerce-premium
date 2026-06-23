import { describe, it, expect, vi } from 'vitest';
import {
  promotionFormSchema,
  storeSettingsSchema,
  paymentSettingsSchema,
  shippingSettingsSchema,
  emailSettingsSchema,
  integrationsSettingsSchema,
  reviewModerationSchema,
  orderStatusSchema,
} from '@/lib/validations';

// ── Promotion Validations ────────────────────────────────────

describe('promotionFormSchema', () => {
  it('validates a correct promotion', () => {
    const result = promotionFormSchema.safeParse({
      name: 'Black Friday',
      type: 'percentage_discount',
      discount_value: 15,
    });
    expect(result.success).toBe(true);
  });

  it('rejects empty name', () => {
    const result = promotionFormSchema.safeParse({
      name: '',
      type: 'percentage_discount',
      discount_value: 10,
    });
    expect(result.success).toBe(false);
  });

  it('rejects invalid type', () => {
    const result = promotionFormSchema.safeParse({
      name: 'Test',
      type: 'invalid_type',
      discount_value: 10,
    });
    expect(result.success).toBe(false);
  });

  it('accepts free_shipping type', () => {
    const result = promotionFormSchema.safeParse({
      name: 'Free Ship',
      type: 'free_shipping',
      discount_value: 0,
    });
    expect(result.success).toBe(true);
  });

  it('accepts buy_x_get_y type', () => {
    const result = promotionFormSchema.safeParse({
      name: 'Buy 2 Get 1',
      type: 'buy_x_get_y',
      discount_value: 1,
    });
    expect(result.success).toBe(true);
  });

  it('defaults stackable to false', () => {
    const result = promotionFormSchema.safeParse({
      name: 'Test',
      type: 'percentage_discount',
      discount_value: 10,
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.stackable).toBe(false);
    }
  });

  it('accepts eligible_product_ids array', () => {
    const result = promotionFormSchema.safeParse({
      name: 'Test',
      type: 'percentage_discount',
      discount_value: 10,
      eligible_product_ids: ['abc', 'def'],
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.eligible_product_ids).toEqual(['abc', 'def']);
    }
  });
});

// ── Store Settings ───────────────────────────────────────────

describe('storeSettingsSchema', () => {
  it('validates correct settings', () => {
    const result = storeSettingsSchema.safeParse({
      store_name: 'FAST SHOPPING',
      currency: 'BRL',
      timezone: 'America/Sao_Paulo',
    });
    expect(result.success).toBe(true);
  });

  it('rejects empty store_name', () => {
    const result = storeSettingsSchema.safeParse({
      store_name: '',
      currency: 'BRL',
      timezone: 'America/Sao_Paulo',
    });
    expect(result.success).toBe(false);
  });

  it('rejects invalid currency', () => {
    const result = storeSettingsSchema.safeParse({
      store_name: 'Test',
      currency: 'GBP',
      timezone: 'America/Sao_Paulo',
    });
    expect(result.success).toBe(false);
  });
});

// ── Payment Settings ─────────────────────────────────────────

describe('paymentSettingsSchema', () => {
  it('validates with defaults', () => {
    const result = paymentSettingsSchema.safeParse({});
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.pix_key_type).toBe('random');
      expect(result.data.card_gateway_enabled).toBe(false);
      expect(result.data.simulation_mode).toBe(true);
    }
  });

  it('validates with explicit values', () => {
    const result = paymentSettingsSchema.safeParse({
      pix_key: '12345678900',
      pix_key_type: 'cpf',
      card_gateway_enabled: true,
      card_gateway_api_key: 'sk_test_123',
    });
    expect(result.success).toBe(true);
  });

  it('rejects invalid pix_key_type', () => {
    const result = paymentSettingsSchema.safeParse({
      pix_key_type: 'invalid',
    });
    expect(result.success).toBe(false);
  });
});

// ── Shipping Settings ────────────────────────────────────────

describe('shippingSettingsSchema', () => {
  it('validates with defaults', () => {
    const result = shippingSettingsSchema.safeParse({});
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.default_shipping_cost).toBe(0);
    }
  });

  it('rejects negative shipping cost', () => {
    const result = shippingSettingsSchema.safeParse({
      default_shipping_cost: -5,
    });
    expect(result.success).toBe(false);
  });
});

// ── Email Settings ───────────────────────────────────────────

describe('emailSettingsSchema', () => {
  it('validates with defaults', () => {
    const result = emailSettingsSchema.safeParse({});
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.smtp_port).toBe(587);
    }
  });

  it('rejects port out of range', () => {
    const result = emailSettingsSchema.safeParse({
      smtp_port: 70000,
    });
    expect(result.success).toBe(false);
  });

  it('accepts valid smtp config', () => {
    const result = emailSettingsSchema.safeParse({
      smtp_host: 'smtp.gmail.com',
      smtp_port: 587,
      smtp_user: 'user@gmail.com',
      smtp_from_email: 'noreply@loja.com',
    });
    expect(result.success).toBe(true);
  });
});

// ── Integrations Settings ────────────────────────────────────

describe('integrationsSettingsSchema', () => {
  it('validates with defaults', () => {
    const result = integrationsSettingsSchema.safeParse({});
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.meta_pixel_enabled).toBe(false);
      expect(result.data.ga4_enabled).toBe(false);
    }
  });

  it('accepts enabled state with IDs', () => {
    const result = integrationsSettingsSchema.safeParse({
      meta_pixel_id: '1234567890',
      meta_pixel_enabled: true,
      ga4_measurement_id: 'G-ABC123',
      ga4_enabled: true,
    });
    expect(result.success).toBe(true);
  });
});

// ── Review Moderation ────────────────────────────────────────

describe('reviewModerationSchema', () => {
  it('validates approved status', () => {
    const result = reviewModerationSchema.safeParse({
      status: 'approved',
    });
    expect(result.success).toBe(true);
  });

  it('validates rejected status', () => {
    const result = reviewModerationSchema.safeParse({
      status: 'rejected',
      response: 'Comentário inapropriado',
    });
    expect(result.success).toBe(true);
  });

  it('rejects invalid status', () => {
    const result = reviewModerationSchema.safeParse({
      status: 'pending',
    });
    expect(result.success).toBe(false);
  });

  it('rejects response longer than 1000 chars', () => {
    const result = reviewModerationSchema.safeParse({
      status: 'approved',
      response: 'x'.repeat(1001),
    });
    expect(result.success).toBe(false);
  });
});

// ── Order Status ─────────────────────────────────────────────

describe('orderStatusSchema', () => {
  it('validates valid status transition', () => {
    const result = orderStatusSchema.safeParse({
      status: 'confirmed',
    });
    expect(result.success).toBe(true);
  });

  it('validates all valid statuses', () => {
    const validStatuses = [
      'pending_payment', 'payment_under_review', 'paid', 'confirmed',
      'picking', 'ready_for_pickup', 'shipped', 'out_for_delivery',
      'delivered', 'canceled', 'refunded', 'return_requested', 'returned', 'failed',
    ];
    validStatuses.forEach(status => {
      const result = orderStatusSchema.safeParse({ status });
      expect(result.success).toBe(true);
    });
  });

  it('rejects invalid status', () => {
    const result = orderStatusSchema.safeParse({
      status: 'nonexistent_status',
    });
    expect(result.success).toBe(false);
  });

  it('accepts optional reason and note', () => {
    const result = orderStatusSchema.safeParse({
      status: 'canceled',
      reason: 'Cliente solicitou',
      note: 'Processado manualmente',
    });
    expect(result.success).toBe(true);
  });
});
