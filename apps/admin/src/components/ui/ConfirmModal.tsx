'use client';

import { useCallback, useEffect, useRef } from 'react';
import { AlertTriangle, X } from 'lucide-react';

// ── Types ────────────────────────────────────────────────────

export interface ConfirmModalProps {
  open: boolean;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'warning' | 'default';
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

// ── Variant styles ───────────────────────────────────────────

const VARIANT_MAP = {
  danger: {
    icon: 'text-[var(--danger)]',
    btn: 'bg-[var(--danger)] hover:brightness-90 text-white',
  },
  warning: {
    icon: 'text-[var(--warning)]',
    btn: 'bg-[var(--warning)] hover:brightness-90 text-white',
  },
  default: {
    icon: 'text-green-700',
    btn: 'bg-accent hover:brightness-110 text-ink-950',
  },
};

// ── Component ────────────────────────────────────────────────

export function ConfirmModal({
  open,
  title,
  description,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  variant = 'default',
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  const style = VARIANT_MAP[variant];

  // Focus trap: focus cancel button on open
  useEffect(() => {
    if (open) {
      cancelRef.current?.focus();
    }
  }, [open]);

  // Close on Escape
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCancel();
      }
    },
    [onCancel],
  );

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 bg-ink-950/28 backdrop-blur-sm flex items-center justify-center z-50"
      onClick={onCancel}
      onKeyDown={handleKeyDown}
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
      data-testid="confirm-modal"
    >
      <div
        className="bg-white border border-ink-200 rounded-xl p-6 w-full max-w-md animate-[scaleIn_0.2s_ease-out]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3 mb-4">
          <AlertTriangle className={`h-5 w-5 shrink-0 mt-0.5 ${style.icon}`} />
          <div className="flex-1">
            <h3 id="confirm-modal-title" className="text-lg font-bold">
              {title}
            </h3>
            {description && (
              <p className="text-sm text-ink-500 mt-1">{description}</p>
            )}
          </div>
          <button
            onClick={onCancel}
            className="p-1 text-ink-500 hover:text-ink-950 transition-colors"
            aria-label="Fechar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex gap-3 justify-end">
          <button
            ref={cancelRef}
            onClick={onCancel}
            className="px-4 py-2 text-sm text-ink-500 hover:text-ink-950 rounded-lg transition-colors"
            data-testid="confirm-modal-cancel"
          >
            {cancelLabel}
          </button>
          <button
            onClick={onConfirm}
            disabled={loading}
            className={`px-4 py-2 text-sm font-semibold rounded-xl transition-all disabled:opacity-50 ${style.btn}`}
            data-testid="confirm-modal-confirm"
          >
            {loading ? 'Aguarde...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
