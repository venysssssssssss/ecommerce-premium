'use client';

import { X, CheckCircle, XCircle, Info, AlertTriangle } from 'lucide-react';
import { useToast, type ToastVariant } from '@/hooks/useToast';

// ── Visual config per variant ────────────────────────────────

const VARIANT_STYLES: Record<
  ToastVariant,
  { bg: string; border: string; text: string; icon: React.ComponentType<{ className?: string }> }
> = {
  success: {
    bg: 'bg-green-500/10',
    border: 'border-green-500/30',
    text: 'text-green-400',
    icon: CheckCircle,
  },
  error: {
    bg: 'bg-red-500/10',
    border: 'border-red-500/30',
    text: 'text-red-400',
    icon: XCircle,
  },
  info: {
    bg: 'bg-blue-500/10',
    border: 'border-blue-500/30',
    text: 'text-blue-400',
    icon: Info,
  },
  warning: {
    bg: 'bg-yellow-500/10',
    border: 'border-yellow-500/30',
    text: 'text-yellow-400',
    icon: AlertTriangle,
  },
};

// ── Toast Container (renders all active toasts) ──────────────

export function ToastContainer() {
  const { toasts, removeToast } = useToast();

  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed top-4 right-4 z-[9999] flex flex-col gap-2 max-w-sm w-full pointer-events-none"
      role="region"
      aria-live="polite"
      aria-label="Notificações"
      data-testid="toast-container"
    >
      {toasts.map((toast) => {
        const style = VARIANT_STYLES[toast.variant];
        const Icon = style.icon;
        return (
          <div
            key={toast.id}
            role="alert"
            data-testid={`toast-${toast.variant}`}
            className={`
              pointer-events-auto flex items-start gap-3 px-4 py-3 rounded-xl border
              backdrop-blur-sm shadow-lg
              animate-[slideIn_0.3s_ease-out]
              ${style.bg} ${style.border}
            `}
          >
            <Icon className={`h-5 w-5 shrink-0 mt-0.5 ${style.text}`} />
            <p className={`text-sm flex-1 ${style.text}`}>{toast.message}</p>
            <button
              onClick={() => removeToast(toast.id)}
              className="shrink-0 p-0.5 rounded-md text-[#A0A0A0] hover:text-[#F5F5F5] transition-colors"
              aria-label="Fechar notificação"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
