import { describe, it, expect } from 'vitest';
import { couponFormSchema, type CouponFormValues } from '@/lib/validations';

// ── Coupon discount calculation logic ────────────────────────

interface CartPreview {
  subtotal: number;
  discount: number;
  final: number;
}

function calculateCouponDiscount(
  subtotal: number,
  type: string,
  discountValue: number,
  minCartTotal: number,
): CartPreview {
  if (subtotal < minCartTotal) {
    return { subtotal, discount: 0, final: subtotal };
  }

  let discount = 0;

  switch (type) {
    case 'percentage_discount':
      discount = subtotal * (discountValue / 100);
      break;
    case 'fixed_discount':
      discount = Math.min(discountValue, subtotal);
      break;
    case 'free_shipping':
      discount = 0; // Shipping discount handled separately
      break;
  }

  return {
    subtotal,
    discount: Math.round(discount * 100) / 100,
    final: Math.round((subtotal - discount) * 100) / 100,
  };
}

function isCouponActive(coupon: {
  is_active: boolean;
  starts_at?: string | null;
  ends_at?: string | null;
  usage_count: number;
  usage_limit_total: number | null;
}): boolean {
  if (!coupon.is_active) return false;

  const now = new Date();
  if (coupon.starts_at && new Date(coupon.starts_at) > now) return false;
  if (coupon.ends_at && new Date(coupon.ends_at) < now) return false;
  if (coupon.usage_limit_total !== null && coupon.usage_count >= coupon.usage_limit_total) return false;

  return true;
}

// ── Tests ────────────────────────────────────────────────────

describe('coupon discount calculation', () => {
  it('calculates percentage discount correctly', () => {
    const result = calculateCouponDiscount(200, 'percentage_discount', 15, 0);
    expect(result.discount).toBe(30);
    expect(result.final).toBe(170);
  });

  it('calculates fixed discount correctly', () => {
    const result = calculateCouponDiscount(200, 'fixed_discount', 50, 0);
    expect(result.discount).toBe(50);
    expect(result.final).toBe(150);
  });

  it('caps fixed discount at subtotal', () => {
    const result = calculateCouponDiscount(30, 'fixed_discount', 50, 0);
    expect(result.discount).toBe(30);
    expect(result.final).toBe(0);
  });

  it('returns 0 discount for free_shipping', () => {
    const result = calculateCouponDiscount(200, 'free_shipping', 0, 0);
    expect(result.discount).toBe(0);
    expect(result.final).toBe(200);
  });

  it('does not apply discount below min cart total', () => {
    const result = calculateCouponDiscount(50, 'percentage_discount', 20, 100);
    expect(result.discount).toBe(0);
    expect(result.final).toBe(50);
  });

  it('applies discount at exact min cart total', () => {
    const result = calculateCouponDiscount(100, 'percentage_discount', 10, 100);
    expect(result.discount).toBe(10);
    expect(result.final).toBe(90);
  });

  it('handles float precision correctly', () => {
    const result = calculateCouponDiscount(99.99, 'percentage_discount', 33.33, 0);
    expect(result.discount).toBe(33.33);
    expect(result.final).toBe(66.66);
  });
});

describe('coupon active status', () => {
  it('is active when all conditions met', () => {
    const result = isCouponActive({
      is_active: true,
      starts_at: '2020-01-01',
      ends_at: '2030-12-31',
      usage_count: 5,
      usage_limit_total: 100,
    });
    expect(result).toBe(true);
  });

  it('is inactive when is_active is false', () => {
    const result = isCouponActive({
      is_active: false,
      usage_count: 0,
      usage_limit_total: null,
    });
    expect(result).toBe(false);
  });

  it('is inactive when start date is in the future', () => {
    const result = isCouponActive({
      is_active: true,
      starts_at: '2099-01-01',
      usage_count: 0,
      usage_limit_total: null,
    });
    expect(result).toBe(false);
  });

  it('is inactive when end date is in the past', () => {
    const result = isCouponActive({
      is_active: true,
      ends_at: '2020-01-01',
      usage_count: 0,
      usage_limit_total: null,
    });
    expect(result).toBe(false);
  });

  it('is inactive when usage limit reached', () => {
    const result = isCouponActive({
      is_active: true,
      usage_count: 10,
      usage_limit_total: 10,
    });
    expect(result).toBe(false);
  });

  it('is active with null usage limit (unlimited)', () => {
    const result = isCouponActive({
      is_active: true,
      usage_count: 999,
      usage_limit_total: null,
    });
    expect(result).toBe(true);
  });

  it('is active with null dates (no date restriction)', () => {
    const result = isCouponActive({
      is_active: true,
      starts_at: null,
      ends_at: null,
      usage_count: 0,
      usage_limit_total: null,
    });
    expect(result).toBe(true);
  });
});

describe('coupon form schema (extended)', () => {
  it('validates complete coupon with all fields', () => {
    const result = couponFormSchema.safeParse({
      code: 'BLACKFRIDAY2026',
      type: 'percentage_discount',
      discount_value: 20,
      min_cart_total: 150,
      usage_limit_total: 100,
      usage_limit_per_user: 1,
      starts_at: '2026-11-25T00:00',
      ends_at: '2026-11-30T23:59',
      is_active: true,
      promotion_id: null,
    });
    expect(result.success).toBe(true);
  });

  it('validates free_shipping with 0 discount', () => {
    const result = couponFormSchema.safeParse({
      code: 'FREESHIP',
      type: 'free_shipping',
      discount_value: 0,
    });
    expect(result.success).toBe(true);
  });

  it('auto-uppercases code', () => {
    const result = couponFormSchema.safeParse({
      code: 'lowercase',
      type: 'fixed_discount',
      discount_value: 10,
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.code).toBe('LOWERCASE');
    }
  });

  it('rejects code longer than 50 chars', () => {
    const result = couponFormSchema.safeParse({
      code: 'A'.repeat(51),
      type: 'fixed_discount',
      discount_value: 10,
    });
    expect(result.success).toBe(false);
  });
});
