'use client';

import { X } from 'lucide-react';

interface RefundModalProps {
  orderNumber: string;
  maxAmount: number;
  amount: number;
  reason: string;
  isPending: boolean;
  onAmountChange: (v: number) => void;
  onReasonChange: (v: string) => void;
  onConfirm: () => void;
  onClose: () => void;
  formatCurrency: (v: number) => string;
}

export function RefundModal({
  orderNumber,
  maxAmount,
  amount,
  reason,
  isPending,
  onAmountChange,
  onReasonChange,
  onConfirm,
  onClose,
  formatCurrency,
}: RefundModalProps) {
  return (
    <div
      className="fixed inset-0 bg-black/60 flex items-center justify-center z-[60]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Confirmar reembolso"
    >
      <div className="card-admin p-6 w-full max-w-md" onClick={(e) => e.stopPropagation()}>
        <h2 className="text-lg font-bold mb-4">Confirmar Reembolso</h2>
        <p className="text-sm text-premium-muted mb-4">
          Pedido: <span className="font-mono text-premium-text">{orderNumber}</span>
        </p>
        <div className="space-y-4">
          <div>
            <label htmlFor="refund-amount" className="block text-sm text-premium-muted mb-1">
              Valor do reembolso
            </label>
            <input
              id="refund-amount"
              type="number"
              className="input-admin w-full"
              value={amount}
              onChange={(e) => onAmountChange(parseFloat(e.target.value) || 0)}
              min={0}
              max={maxAmount}
              step="0.01"
            />
            <p className="text-xs text-premium-muted mt-1">
              Valor total do pedido: {formatCurrency(maxAmount)}
            </p>
          </div>
          <div>
            <label htmlFor="refund-reason" className="block text-sm text-premium-muted mb-1">
              Motivo *
            </label>
            <textarea
              id="refund-reason"
              className="input-admin w-full h-20"
              value={reason}
              onChange={(e) => onReasonChange(e.target.value)}
              placeholder="Descreva o motivo do reembolso..."
            />
          </div>
          <div className="flex gap-3 justify-end">
            <button
              onClick={onClose}
              className="btn-outline px-4 py-2 rounded-lg text-sm"
            >
              Cancelar
            </button>
            <button
              onClick={onConfirm}
              disabled={!reason.trim() || amount <= 0 || isPending}
              className="bg-red-500/10 text-red-400 border border-red-500/20 px-4 py-2 rounded-lg text-sm font-medium hover:bg-red-500/20 transition-colors disabled:opacity-50"
            >
              {isPending ? 'Processando...' : 'Confirmar Reembolso'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
