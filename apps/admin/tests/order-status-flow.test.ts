import { describe, it, expect } from 'vitest';

// ── Order status machine logic (pure unit tests) ─────────────

type OrderStatus =
  | 'pending_payment' | 'payment_under_review' | 'paid' | 'confirmed'
  | 'picking' | 'ready_for_pickup' | 'shipped' | 'out_for_delivery'
  | 'delivered' | 'canceled' | 'refunded' | 'return_requested'
  | 'returned' | 'failed';

// Valid status transitions map
const VALID_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending_payment: ['paid', 'payment_under_review', 'canceled', 'failed'],
  payment_under_review: ['paid', 'failed', 'canceled'],
  paid: ['confirmed', 'canceled', 'refunded'],
  confirmed: ['picking', 'canceled'],
  picking: ['ready_for_pickup', 'shipped'],
  ready_for_pickup: ['shipped'],
  shipped: ['out_for_delivery', 'delivered'],
  out_for_delivery: ['delivered'],
  delivered: ['return_requested', 'refunded'],
  canceled: [],
  refunded: [],
  return_requested: ['returned', 'delivered'],
  returned: ['refunded'],
  failed: ['pending_payment'],
};

function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return VALID_TRANSITIONS[from]?.includes(to) ?? false;
}

function getNextStatuses(current: OrderStatus): OrderStatus[] {
  return VALID_TRANSITIONS[current] || [];
}

// Status labels (PT-BR)
const STATUS_LABELS: Record<OrderStatus, string> = {
  pending_payment: 'Ag. Pagamento',
  payment_under_review: 'Pagamento em Análise',
  paid: 'Pago',
  confirmed: 'Confirmado',
  picking: 'Separando',
  ready_for_pickup: 'Pronto para Envio',
  shipped: 'Enviado',
  out_for_delivery: 'Saiu para Entrega',
  delivered: 'Entregue',
  canceled: 'Cancelado',
  refunded: 'Reembolsado',
  return_requested: 'Devolução Solicitada',
  returned: 'Devolvido',
  failed: 'Falhou',
};

// ── Tests ────────────────────────────────────────────────────

describe('order status transitions', () => {
  describe('happy path (normal flow)', () => {
    it('pending_payment → paid', () => {
      expect(canTransition('pending_payment', 'paid')).toBe(true);
    });

    it('paid → confirmed', () => {
      expect(canTransition('paid', 'confirmed')).toBe(true);
    });

    it('confirmed → picking', () => {
      expect(canTransition('confirmed', 'picking')).toBe(true);
    });

    it('picking → shipped', () => {
      expect(canTransition('picking', 'shipped')).toBe(true);
    });

    it('shipped → delivered', () => {
      expect(canTransition('shipped', 'delivered')).toBe(true);
    });

    it('full flow: pending → paid → confirmed → picking → shipped → delivered', () => {
      const flow: OrderStatus[] = [
        'pending_payment', 'paid', 'confirmed', 'picking', 'shipped', 'delivered',
      ];
      for (let i = 0; i < flow.length - 1; i++) {
        expect(canTransition(flow[i], flow[i + 1])).toBe(true);
      }
    });
  });

  describe('cancelation flow', () => {
    it('pending_payment → canceled', () => {
      expect(canTransition('pending_payment', 'canceled')).toBe(true);
    });

    it('paid → canceled', () => {
      expect(canTransition('paid', 'canceled')).toBe(true);
    });

    it('confirmed → canceled', () => {
      expect(canTransition('confirmed', 'canceled')).toBe(true);
    });

    it('cannot cancel after shipped', () => {
      expect(canTransition('shipped', 'canceled')).toBe(false);
    });

    it('cannot cancel after delivered', () => {
      expect(canTransition('delivered', 'canceled')).toBe(false);
    });

    it('canceled is terminal (no transitions out)', () => {
      expect(getNextStatuses('canceled')).toEqual([]);
    });
  });

  describe('refund flow', () => {
    it('paid → refunded', () => {
      expect(canTransition('paid', 'refunded')).toBe(true);
    });

    it('delivered → refunded', () => {
      expect(canTransition('delivered', 'refunded')).toBe(true);
    });

    it('refunded is terminal', () => {
      expect(getNextStatuses('refunded')).toEqual([]);
    });
  });

  describe('return flow', () => {
    it('delivered → return_requested', () => {
      expect(canTransition('delivered', 'return_requested')).toBe(true);
    });

    it('return_requested → returned', () => {
      expect(canTransition('return_requested', 'returned')).toBe(true);
    });

    it('returned → refunded', () => {
      expect(canTransition('returned', 'refunded')).toBe(true);
    });
  });

  describe('invalid transitions', () => {
    it('cannot go backwards: confirmed → paid', () => {
      expect(canTransition('confirmed', 'paid')).toBe(false);
    });

    it('cannot skip: pending_payment → shipped', () => {
      expect(canTransition('pending_payment', 'shipped')).toBe(false);
    });

    it('cannot go from delivered → pending_payment', () => {
      expect(canTransition('delivered', 'pending_payment')).toBe(false);
    });

    it('cannot go from canceled → paid', () => {
      expect(canTransition('canceled', 'paid')).toBe(false);
    });
  });

  describe('payment review flow', () => {
    it('pending → payment_under_review', () => {
      expect(canTransition('pending_payment', 'payment_under_review')).toBe(true);
    });

    it('payment_under_review → paid', () => {
      expect(canTransition('payment_under_review', 'paid')).toBe(true);
    });

    it('payment_under_review → failed', () => {
      expect(canTransition('payment_under_review', 'failed')).toBe(true);
    });

    it('failed → pending_payment (retry)', () => {
      expect(canTransition('failed', 'pending_payment')).toBe(true);
    });
  });
});

describe('getNextStatuses', () => {
  it('returns available statuses for pending_payment', () => {
    const next = getNextStatuses('pending_payment');
    expect(next).toContain('paid');
    expect(next).toContain('canceled');
    expect(next.length).toBe(4);
  });

  it('returns empty for terminal statuses', () => {
    expect(getNextStatuses('canceled')).toEqual([]);
    expect(getNextStatuses('refunded')).toEqual([]);
  });
});

describe('status labels', () => {
  it('all statuses have PT-BR labels', () => {
    const allStatuses: OrderStatus[] = Object.keys(VALID_TRANSITIONS) as OrderStatus[];
    allStatuses.forEach(status => {
      expect(STATUS_LABELS[status]).toBeDefined();
      expect(STATUS_LABELS[status].length).toBeGreaterThan(0);
    });
  });

  it('has 14 statuses total', () => {
    expect(Object.keys(STATUS_LABELS).length).toBe(14);
  });
});
