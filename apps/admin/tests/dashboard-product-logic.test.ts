import { describe, it, expect } from 'vitest';

// ── Dashboard KPI computation logic ──────────────────────────

interface KpiData {
  revenue: number;
  orders: number;
  customers: number;
  avgTicket: number;
  previousRevenue?: number;
  previousOrders?: number;
}

function computeAvgTicket(revenue: number, orders: number): number {
  if (orders === 0) return 0;
  return Math.round((revenue / orders) * 100) / 100;
}

function computeTrendPercent(current: number, previous: number): number | null {
  if (previous === 0) return current > 0 ? 100 : null;
  return Math.round(((current - previous) / previous) * 10000) / 100;
}

function formatCurrency(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(value);
}

function formatTrend(pct: number | null): string {
  if (pct === null) return '';
  const sign = pct >= 0 ? '+' : '';
  return `${sign}${pct}%`;
}

// ── Product filter logic ─────────────────────────────────────

interface ProductFilter {
  query?: string;
  status?: string;
  category_id?: string;
  brand_id?: string;
  price_min?: number;
  price_max?: number;
}

function buildProductQueryParams(filter: ProductFilter): Record<string, string> {
  const params: Record<string, string> = {};

  if (filter.query) params.q = filter.query;
  if (filter.status) params.status = filter.status;
  if (filter.category_id) params.category_id = filter.category_id;
  if (filter.brand_id) params.brand_id = filter.brand_id;
  if (filter.price_min !== undefined) params.price_min = String(filter.price_min);
  if (filter.price_max !== undefined) params.price_max = String(filter.price_max);

  return params;
}

function serializeFiltersToURL(filter: ProductFilter): string {
  const params = new URLSearchParams();
  Object.entries(buildProductQueryParams(filter)).forEach(([k, v]) => {
    if (v) params.set(k, v);
  });
  return params.toString();
}

// ── Tests ────────────────────────────────────────────────────

describe('dashboard KPI computations', () => {
  describe('computeAvgTicket', () => {
    it('calculates correctly', () => {
      expect(computeAvgTicket(10000, 50)).toBe(200);
    });

    it('returns 0 when no orders', () => {
      expect(computeAvgTicket(0, 0)).toBe(0);
    });

    it('handles fractional values', () => {
      expect(computeAvgTicket(999.99, 3)).toBe(333.33);
    });
  });

  describe('computeTrendPercent', () => {
    it('calculates positive trend', () => {
      expect(computeTrendPercent(150, 100)).toBe(50);
    });

    it('calculates negative trend', () => {
      expect(computeTrendPercent(80, 100)).toBe(-20);
    });

    it('returns 100% when previous is 0 and current > 0', () => {
      expect(computeTrendPercent(50, 0)).toBe(100);
    });

    it('returns null when both are 0', () => {
      expect(computeTrendPercent(0, 0)).toBeNull();
    });

    it('handles exact same value (0% change)', () => {
      expect(computeTrendPercent(100, 100)).toBe(0);
    });

    it('handles decimal precision', () => {
      expect(computeTrendPercent(333, 1000)).toBe(-66.7);
    });
  });

  describe('formatCurrency', () => {
    it('formats BRL correctly', () => {
      const result = formatCurrency(1500.50);
      expect(result).toContain('1.500,50');
    });

    it('formats zero', () => {
      const result = formatCurrency(0);
      expect(result).toContain('0,00');
    });
  });

  describe('formatTrend', () => {
    it('formats positive trend with +', () => {
      expect(formatTrend(15.5)).toBe('+15.5%');
    });

    it('formats negative trend', () => {
      expect(formatTrend(-8.3)).toBe('-8.3%');
    });

    it('formats zero trend', () => {
      expect(formatTrend(0)).toBe('+0%');
    });

    it('returns empty for null', () => {
      expect(formatTrend(null)).toBe('');
    });
  });
});

describe('product filter logic', () => {
  describe('buildProductQueryParams', () => {
    it('returns empty for no filters', () => {
      expect(buildProductQueryParams({})).toEqual({});
    });

    it('includes query param', () => {
      const params = buildProductQueryParams({ query: 'iphone' });
      expect(params.q).toBe('iphone');
    });

    it('includes status filter', () => {
      const params = buildProductQueryParams({ status: 'published' });
      expect(params.status).toBe('published');
    });

    it('includes category_id', () => {
      const params = buildProductQueryParams({ category_id: 'uuid-123' });
      expect(params.category_id).toBe('uuid-123');
    });

    it('includes price range', () => {
      const params = buildProductQueryParams({ price_min: 50, price_max: 200 });
      expect(params.price_min).toBe('50');
      expect(params.price_max).toBe('200');
    });

    it('includes all filters combined', () => {
      const params = buildProductQueryParams({
        query: 'case',
        status: 'published',
        category_id: 'cat-1',
        brand_id: 'brand-1',
        price_min: 10,
        price_max: 100,
      });
      expect(Object.keys(params)).toHaveLength(6);
    });
  });

  describe('serializeFiltersToURL', () => {
    it('serializes to URL string', () => {
      const url = serializeFiltersToURL({ query: 'teste', status: 'published' });
      expect(url).toContain('q=teste');
      expect(url).toContain('status=published');
    });

    it('returns empty string for no filters', () => {
      expect(serializeFiltersToURL({})).toBe('');
    });
  });
});
