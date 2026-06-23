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

  const modalRef = useRef<HTMLDivElement>(null);

  // Focus trap
  useEffect(() => {
    if (!open) return;
    const modal = modalRef.current;
    if (!modal) return;

    const focusable = modal.querySelectorAll<HTMLElement>(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
    );
    const first = focusable[0];
    const last = focusable[focusable.length - 1];

    function trapFocus(e: KeyboardEvent) {
      if (e.key !== 'Tab') return;
      if (e.shiftKey) {
        if (document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        }
      } else {
        if (document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    }

    modal.addEventListener('keydown', trapFocus);
    cancelRef.current?.focus();
    return () => modal.removeEventListener('keydown', trapFocus);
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
      className="fixed inset-0 bg-ink-950/28 backdrop-blur-sm flex items-end md:items-center justify-center z-50"
      onClick={onCancel}
      onKeyDown={handleKeyDown}
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
      data-testid="confirm-modal"
    >
      <div
        ref={modalRef}
        className="admin-surface border border-[var(--border)] p-6 w-full flex flex-col h-full rounded-none sm:h-auto sm:max-h-[85vh] sm:rounded-t-2xl md:rounded-xl md:max-w-md animate-[slideUp_0.2s_ease-out] md:animate-[scaleIn_0.2s_ease-out]"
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
            className="p-1 text-ink-500 hover:text-ink-950 transition-colors md:hidden"
            aria-label="Fechar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-auto md:mt-4 flex flex-col-reverse md:flex-row gap-3 justify-end">
          <button
            ref={cancelRef}
            onClick={onCancel}
            className="px-4 py-3 md:py-2 text-[15px] md:text-sm font-medium border border-ink-200 md:border-transparent text-ink-600 md:text-ink-500 hover:bg-ink-50 md:hover:bg-transparent md:hover:text-ink-950 rounded-xl md:rounded-lg transition-colors"
            data-testid="confirm-modal-cancel"
          >
            {cancelLabel}
          </button>
          <button
            onClick={onConfirm}
            disabled={loading}
            className={`px-4 py-3 md:py-2 text-[15px] md:text-sm font-semibold rounded-xl transition-all disabled:opacity-50 ${style.btn}`}
            data-testid="confirm-modal-confirm"
          >
            {loading ? 'Aguarde...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
