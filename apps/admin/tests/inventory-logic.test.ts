import { describe, it, expect } from 'vitest';
import { inventoryAdjustmentSchema } from '@/lib/validations';

// ── Inventory stock computation logic ────────────────────────

interface StockItem {
  sku: string;
  stock_quantity: number;
  low_stock_threshold: number;
}

type StockStatus = 'in_stock' | 'low_stock' | 'out_of_stock';

function computeStockStatus(item: StockItem): StockStatus {
  if (item.stock_quantity <= 0) return 'out_of_stock';
  if (item.stock_quantity <= item.low_stock_threshold) return 'low_stock';
  return 'in_stock';
}

function applyAdjustment(
  current: number,
  quantity: number,
  reason: string,
): { newQuantity: number; valid: boolean; error?: string } {
  const newQty = current + quantity;

  if (newQty < 0) {
    return { newQuantity: current, valid: false, error: 'Estoque não pode ficar negativo' };
  }

  return { newQuantity: newQty, valid: true };
}

function filterByStockStatus(items: StockItem[], filter: 'all' | 'low' | 'out'): StockItem[] {
  switch (filter) {
    case 'low':
      return items.filter(i => i.stock_quantity > 0 && i.stock_quantity <= i.low_stock_threshold);
    case 'out':
      return items.filter(i => i.stock_quantity <= 0);
    default:
      return items;
  }
}

// ── Tests ────────────────────────────────────────────────────

describe('computeStockStatus', () => {
  it('returns in_stock when above threshold', () => {
    expect(computeStockStatus({ sku: 'A', stock_quantity: 50, low_stock_threshold: 10 })).toBe('in_stock');
  });

  it('returns low_stock when at threshold', () => {
    expect(computeStockStatus({ sku: 'B', stock_quantity: 10, low_stock_threshold: 10 })).toBe('low_stock');
  });

  it('returns low_stock when below threshold but > 0', () => {
    expect(computeStockStatus({ sku: 'C', stock_quantity: 3, low_stock_threshold: 10 })).toBe('low_stock');
  });

  it('returns out_of_stock when 0', () => {
    expect(computeStockStatus({ sku: 'D', stock_quantity: 0, low_stock_threshold: 10 })).toBe('out_of_stock');
  });

  it('returns out_of_stock when negative', () => {
    expect(computeStockStatus({ sku: 'E', stock_quantity: -1, low_stock_threshold: 10 })).toBe('out_of_stock');
  });

  it('returns in_stock when threshold is 0 and stock > 0', () => {
    expect(computeStockStatus({ sku: 'F', stock_quantity: 1, low_stock_threshold: 0 })).toBe('in_stock');
  });
});

describe('applyAdjustment', () => {
  it('adds stock (manual entry)', () => {
    const result = applyAdjustment(10, 5, 'manual_entry');
    expect(result.valid).toBe(true);
    expect(result.newQuantity).toBe(15);
  });

  it('removes stock (manual exit)', () => {
    const result = applyAdjustment(10, -3, 'manual_exit');
    expect(result.valid).toBe(true);
    expect(result.newQuantity).toBe(7);
  });

  it('sets to zero exactly', () => {
    const result = applyAdjustment(5, -5, 'correction');
    expect(result.valid).toBe(true);
    expect(result.newQuantity).toBe(0);
  });

  it('rejects going negative', () => {
    const result = applyAdjustment(3, -5, 'loss');
    expect(result.valid).toBe(false);
    expect(result.newQuantity).toBe(3); // unchanged
    expect(result.error).toBeDefined();
  });

  it('handles large additions', () => {
    const result = applyAdjustment(0, 10000, 'manual_entry');
    expect(result.valid).toBe(true);
    expect(result.newQuantity).toBe(10000);
  });

  it('handles return (positive adjustment)', () => {
    const result = applyAdjustment(10, 2, 'return');
    expect(result.valid).toBe(true);
    expect(result.newQuantity).toBe(12);
  });
});

describe('filterByStockStatus', () => {
  const items: StockItem[] = [
    { sku: 'A', stock_quantity: 50, low_stock_threshold: 10 },
    { sku: 'B', stock_quantity: 5, low_stock_threshold: 10 },
    { sku: 'C', stock_quantity: 0, low_stock_threshold: 5 },
    { sku: 'D', stock_quantity: 3, low_stock_threshold: 3 },
    { sku: 'E', stock_quantity: 100, low_stock_threshold: 20 },
  ];

  it('returns all items for "all" filter', () => {
    expect(filterByStockStatus(items, 'all')).toHaveLength(5);
  });

  it('returns only low stock items', () => {
    const result = filterByStockStatus(items, 'low');
    expect(result).toHaveLength(2); // B (5<=10) and D (3<=3)
    expect(result.map(i => i.sku)).toEqual(['B', 'D']);
  });

  it('returns only out of stock items', () => {
    const result = filterByStockStatus(items, 'out');
    expect(result).toHaveLength(1);
    expect(result[0].sku).toBe('C');
  });
});

describe('inventoryAdjustmentSchema (extended)', () => {
  const validUUID = '550e8400-e29b-41d4-a716-446655440000';

  it('validates all valid reasons', () => {
    const reasons = ['manual_entry', 'manual_exit', 'correction', 'return', 'loss', 'damage'];
    reasons.forEach(reason => {
      const result = inventoryAdjustmentSchema.safeParse({
        variant_id: validUUID,
        quantity: 1,
        reason,
      });
      expect(result.success).toBe(true);
    });
  });

  it('allows notes up to 500 chars', () => {
    const result = inventoryAdjustmentSchema.safeParse({
      variant_id: validUUID,
      quantity: 5,
      reason: 'correction',
      notes: 'x'.repeat(500),
    });
    expect(result.success).toBe(true);
  });

  it('rejects notes over 500 chars', () => {
    const result = inventoryAdjustmentSchema.safeParse({
      variant_id: validUUID,
      quantity: 5,
      reason: 'correction',
      notes: 'x'.repeat(501),
    });
    expect(result.success).toBe(false);
  });

  it('accepts quantity 0 (no-op adjustment)', () => {
    const result = inventoryAdjustmentSchema.safeParse({
      variant_id: validUUID,
      quantity: 0,
      reason: 'correction',
    });
    expect(result.success).toBe(true);
  });
});
