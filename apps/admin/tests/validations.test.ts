import { describe, it, expect } from 'vitest';
import {
  productFormSchema,
  categoryFormSchema,
  brandFormSchema,
  couponFormSchema,
  inventoryAdjustmentSchema,
  refundFormSchema,
  loginFormSchema,
  inviteUserSchema,
} from '@/lib/validations';

describe('productFormSchema', () => {
  it('validates a correct product', () => {
    const result = productFormSchema.safeParse({
      name: 'Test Product',
      variants: [{ sku: 'TST-001', name: 'Default', price: 99.90 }],
    });
    expect(result.success).toBe(true);
  });

  it('rejects empty name', () => {
    const result = productFormSchema.safeParse({
      name: '',
      variants: [{ sku: 'TST-001', name: 'Default', price: 99.90 }],
    });
    expect(result.success).toBe(false);
  });

  it('rejects no variants', () => {
    const result = productFormSchema.safeParse({
      name: 'Test',
      variants: [],
    });
    expect(result.success).toBe(false);
  });

  it('rejects variant without SKU', () => {
    const result = productFormSchema.safeParse({
      name: 'Test',
      variants: [{ sku: '', name: 'V1', price: 10 }],
    });
    expect(result.success).toBe(false);
  });

  it('rejects variant with price 0', () => {
    const result = productFormSchema.safeParse({
      name: 'Test',
      variants: [{ sku: 'SKU', name: 'V1', price: 0 }],
    });
    expect(result.success).toBe(false);
  });

  it('coerces string numbers for price', () => {
    const result = productFormSchema.safeParse({
      name: 'Test',
      variants: [{ sku: 'SKU', name: 'V1', price: '99.90' }],
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.variants[0].price).toBe(99.90);
    }
  });

  it('defaults status to published', () => {
    const result = productFormSchema.safeParse({
      name: 'Test',
      variants: [{ sku: 'SKU', name: 'V1', price: 10 }],
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.status).toBe('published');
    }
  });
});

describe('loginFormSchema', () => {
  it('validates correct email and password', () => {
    const result = loginFormSchema.safeParse({
      email: 'admin@example.com',
      password: '123456',
    });
    expect(result.success).toBe(true);
  });

  it('rejects invalid email', () => {
    const result = loginFormSchema.safeParse({
      email: 'not-an-email',
      password: '123456',
    });
    expect(result.success).toBe(false);
  });

  it('rejects short password', () => {
    const result = loginFormSchema.safeParse({
      email: 'admin@example.com',
      password: '12345',
    });
    expect(result.success).toBe(false);
  });

  it('accepts minimum 6-char password', () => {
    const result = loginFormSchema.safeParse({
      email: 'admin@example.com',
      password: '123456',
    });
    expect(result.success).toBe(true);
  });
});

describe('couponFormSchema', () => {
  it('validates a correct coupon', () => {
    const result = couponFormSchema.safeParse({
      code: 'THURAM10',
      type: 'percentage_discount',
      discount_value: 10,
    });
    expect(result.success).toBe(true);
  });

  it('uppercases code', () => {
    const result = couponFormSchema.safeParse({
      code: 'thuram10',
      type: 'percentage_discount',
      discount_value: 10,
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.code).toBe('THURAM10');
    }
  });

  it('rejects empty code', () => {
    const result = couponFormSchema.safeParse({
      code: '',
      type: 'percentage_discount',
      discount_value: 10,
    });
    expect(result.success).toBe(false);
  });

  it('rejects negative discount_value', () => {
    const result = couponFormSchema.safeParse({
      code: 'NEGATIVE',
      type: 'percentage_discount',
      discount_value: -1,
    });
    expect(result.success).toBe(false);
  });

  it('accepts discount_value 0 (valid for free_shipping)', () => {
    const result = couponFormSchema.safeParse({
      code: 'SHIPFREE',
      type: 'free_shipping',
      discount_value: 0,
    });
    expect(result.success).toBe(true);
  });
});

describe('inventoryAdjustmentSchema', () => {
  it('validates positive adjustment', () => {
    const result = inventoryAdjustmentSchema.safeParse({
      variant_id: '550e8400-e29b-41d4-a716-446655440000',
      quantity: 10,
      reason: 'manual_entry',
    });
    expect(result.success).toBe(true);
  });

  it('validates negative adjustment', () => {
    const result = inventoryAdjustmentSchema.safeParse({
      variant_id: '550e8400-e29b-41d4-a716-446655440000',
      quantity: -5,
      reason: 'loss',
    });
    expect(result.success).toBe(true);
  });

  it('rejects invalid variant_id format', () => {
    const result = inventoryAdjustmentSchema.safeParse({
      variant_id: 'not-a-uuid',
      quantity: 10,
      reason: 'manual_entry',
    });
    expect(result.success).toBe(false);
  });

  it('rejects invalid reason', () => {
    const result = inventoryAdjustmentSchema.safeParse({
      variant_id: '550e8400-e29b-41d4-a716-446655440000',
      quantity: 10,
      reason: 'invalid_reason',
    });
    expect(result.success).toBe(false);
  });
});

describe('refundFormSchema', () => {
  it('validates correct refund', () => {
    const result = refundFormSchema.safeParse({
      amount: 150.00,
      reason: 'Customer requested refund',
    });
    expect(result.success).toBe(true);
  });

  it('rejects amount 0', () => {
    const result = refundFormSchema.safeParse({
      amount: 0,
      reason: 'Refund',
    });
    expect(result.success).toBe(false);
  });

  it('rejects empty reason', () => {
    const result = refundFormSchema.safeParse({
      amount: 50,
      reason: '',
    });
    expect(result.success).toBe(false);
  });
});

describe('inviteUserSchema', () => {
  it('validates correct invite', () => {
    const result = inviteUserSchema.safeParse({
      email: 'user@example.com',
      role: 'manager',
    });
    expect(result.success).toBe(true);
  });

  it('rejects invalid email', () => {
    const result = inviteUserSchema.safeParse({
      email: 'bad-email',
      role: 'manager',
    });
    expect(result.success).toBe(false);
  });

  it('rejects invalid role', () => {
    const result = inviteUserSchema.safeParse({
      email: 'user@example.com',
      role: 'superadmin',
    });
    expect(result.success).toBe(false);
  });

  it('accepts optional store_ids', () => {
    const result = inviteUserSchema.safeParse({
      email: 'user@example.com',
      role: 'viewer',
      store_ids: ['550e8400-e29b-41d4-a716-446655440000'],
    });
    expect(result.success).toBe(true);
  });
});

describe('brandFormSchema', () => {
  it('validates correct brand', () => {
    const result = brandFormSchema.safeParse({
      name: 'Samsung',
      slug: 'samsung',
    });
    expect(result.success).toBe(true);
  });

  it('rejects empty name', () => {
    const result = brandFormSchema.safeParse({ name: '' });
    expect(result.success).toBe(false);
  });

  it('defaults is_active to true', () => {
    const result = brandFormSchema.safeParse({ name: 'Test' });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.is_active).toBe(true);
    }
  });
});

describe('categoryFormSchema', () => {
  it('validates correct category', () => {
    const result = categoryFormSchema.safeParse({ name: 'Capinhas' });
    expect(result.success).toBe(true);
  });

  it('rejects empty name', () => {
    const result = categoryFormSchema.safeParse({ name: '' });
    expect(result.success).toBe(false);
  });

  it('allows null parent_id', () => {
    const result = categoryFormSchema.safeParse({
      name: 'Subcategory',
      parent_id: null,
    });
    expect(result.success).toBe(true);
  });

  it('accepts image_url as empty string', () => {
    const result = categoryFormSchema.safeParse({
      name: 'Test',
      image_url: '',
    });
    expect(result.success).toBe(true);
  });
});
