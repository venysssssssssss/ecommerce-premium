'use client';

import { useEffect, useRef } from 'react';
import { X, CheckCircle, XCircle, Info, AlertTriangle } from 'lucide-react';
import { useToast, type ToastVariant } from '@/hooks/useToast';

// ── Visual config per variant ────────────────────────────────

const VARIANT_STYLES: Record<
  ToastVariant,
  { bg: string; border: string; text: string; icon: React.ComponentType<{ className?: string }> }
> = {
  success: {
    bg: 'bg-green-50',
    border: 'border-green-500/30',
    text: 'text-green-700',
    icon: CheckCircle,
  },
  error: {
    bg: 'bg-[var(--danger-tint)]',
    border: 'border-red-500/30',
    text: 'text-[var(--danger)]',
    icon: XCircle,
  },
  info: {
    bg: 'bg-ink-100',
    border: 'border-blue-500/30',
    text: 'text-ink-700',
    icon: Info,
  },
  warning: {
    bg: 'bg-[var(--warning-tint)]',
    border: 'border-yellow-500/30',
    text: 'text-[var(--warning)]',
    icon: AlertTriangle,
  },
};

// ── Toast item with progress bar ─────────────────────────────

function ToastItem({
  id,
  message,
  variant,
  onDismiss,
}: {
  id: string;
  message: string;
  variant: ToastVariant;
  onDismiss: () => void;
}) {
  const progressRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = progressRef.current;
    if (!el) return;
    // Force reflow then start transition
    el.style.transition = 'none';
    el.style.width = '100%';
    void el.offsetWidth;
    el.style.transition = 'width 5s linear';
    el.style.width = '0%';
  }, [id]);

  const style = VARIANT_STYLES[variant];
  const Icon = style.icon;

  return (
    <div
      role="alert"
      data-testid={`toast-${variant}`}
      className={`
        pointer-events-auto relative flex items-start gap-3 px-4 py-3 rounded-xl border
        shadow-lg animate-[slideIn_0.3s_ease-out]
        ${style.bg} ${style.border}
      `}
    >
      <Icon className={`h-5 w-5 shrink-0 mt-0.5 ${style.text}`} />
      <p className={`text-sm flex-1 ${style.text}`}>{message}</p>
      <button
        onClick={onDismiss}
        className="shrink-0 p-0.5 rounded-md text-ink-500 hover:text-ink-950 transition-colors"
        aria-label="Fechar notificação"
      >
        <X className="h-4 w-4" />
      </button>
      {/* Progress bar */}
      <div className="absolute bottom-0 left-0 right-0 h-0.5 rounded-b-xl overflow-hidden">
        <div
          ref={progressRef}
          className="h-full bg-current opacity-20 rounded-full"
          style={{ width: '100%' }}
        />
      </div>
    </div>
  );
}

// ── Toast Container (max 3 visible, top-right) ───────────────

export function ToastContainer() {
  const { toasts, removeToast } = useToast();

  if (toasts.length === 0) return null;

  const visible = toasts.slice(-3);

  return (
    <div
      className="fixed inset-x-4 top-4 z-[9999] flex w-auto max-w-sm flex-col gap-2 pointer-events-none sm:left-auto sm:w-full"
      role="region"
      aria-live="polite"
      aria-label="Notificações"
      data-testid="toast-container"
    >
      {visible.map((toast) => (
        <ToastItem
          key={toast.id}
          id={toast.id}
          message={toast.message}
          variant={toast.variant}
          onDismiss={() => removeToast(toast.id)}
        />
      ))}
    </div>
  );
}
