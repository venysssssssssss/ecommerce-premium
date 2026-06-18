'use client';

import Link from 'next/link';
import { Lightbulb, CheckCircle2, EyeOff } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';

// ── Types ────────────────────────────────────────────────────

export interface GrowthAction {
  id: string;
  title: string;
  impact: string;
  reason: string;
  severity: 'urgent' | 'opportunity' | 'info';
  count: number;
  cta: { label: string; href: string };
}

export interface GrowthActionsProps {
  actions: GrowthAction[];
  isLoading: boolean;
  onDismiss: (params: { id: string; status: 'dismissed' | 'completed' }) => void;
  isDismissing: boolean;
}

// ── Constants ────────────────────────────────────────────────

const SEVERITY_STYLES: Record<GrowthAction['severity'], { border: string; bg: string; text: string }> = {
  urgent: {
    border: 'border-l-[var(--danger)]',
    bg: 'bg-[var(--danger-tint)]/50',
    text: 'text-[var(--danger)]',
  },
  opportunity: {
    border: 'border-l-green-700',
    bg: 'bg-green-50/50',
    text: 'text-green-700',
  },
  info: {
    border: 'border-l-blue-600',
    bg: 'bg-blue-50/50',
    text: 'text-blue-700',
  },
};

const SEVERITY_LABELS: Record<GrowthAction['severity'], string> = {
  urgent: 'Urgente',
  opportunity: 'Oportunidade',
  info: 'Info',
};

const BG_GRADIENTS: Record<GrowthAction['severity'], string> = {
  urgent: 'var(--danger-tint)',
  opportunity: 'var(--green-50)',
  info: '#EFF6FF',
};

// ── Component ────────────────────────────────────────────────

export function GrowthActions({ actions, isLoading, onDismiss, isDismissing }: GrowthActionsProps) {
  if (!isLoading && actions.length === 0) return null;

  return (
    <div className="card-admin p-5 mb-6">
      <div className="flex items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <Lightbulb className="h-5 w-5 text-green-700" /> O que fazer hoje
          </h2>
          <p className="eyebrow mt-1">
            Acoes praticas calculadas pelos dados da loja.
          </p>
        </div>
        {actions.length > 0 && (
          <span className="eyebrow font-mono">
            {actions.length}/7 acoes
          </span>
        )}
      </div>

      {isLoading ? (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="border border-ink-200 rounded-xl p-4 animate-pulse">
              <div className="h-4 bg-ink-100 rounded w-24 mb-3" />
              <div className="h-5 bg-ink-100 rounded w-4/5 mb-2" />
              <div className="h-3 bg-ink-100 rounded w-full" />
            </div>
          ))}
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {actions.map((action) => {
            const styles = SEVERITY_STYLES[action.severity];
            return (
              <div
                key={action.id}
                className={`rounded-xl border border-ink-200 p-4 border-l-4 bg-white ${styles.border}`}
                style={{
                  background: `linear-gradient(135deg, ${BG_GRADIENTS[action.severity]}, white)`,
                }}
              >
                <div className="flex items-start justify-between gap-3 mb-3">
                  <span className={`text-[10px] uppercase tracking-wider font-semibold ${styles.text}`}>
                    {SEVERITY_LABELS[action.severity]}
                  </span>
                  <Badge variant="neutral" size="sm">{action.count}</Badge>
                </div>
                <h3 className="font-semibold text-sm text-ink-950 mb-2">{action.title}</h3>
                <p className="eyebrow mb-2">{action.impact}</p>
                <p className="text-[11px] text-ink-500 mb-4">
                  Por que apareceu: {action.reason}
                </p>
                <div className="flex flex-wrap gap-2">
                  <Link
                    href={action.cta.href}
                    className="inline-flex items-center rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-ink-950 hover:shadow-md transition-all"
                  >
                    {action.cta.label}
                  </Link>
                  <button
                    type="button"
                    onClick={() => onDismiss({ id: action.id, status: 'completed' })}
                    className="inline-flex items-center gap-1 rounded-lg border border-ink-200 px-2.5 py-1.5 eyebrow hover:text-ink-950 transition-colors"
                    disabled={isDismissing}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Concluir
                  </button>
                  <button
                    type="button"
                    onClick={() => onDismiss({ id: action.id, status: 'dismissed' })}
                    className="inline-flex items-center gap-1 rounded-lg border border-ink-200 px-2.5 py-1.5 eyebrow hover:text-ink-950 transition-colors"
                    disabled={isDismissing}
                  >
                    <EyeOff className="h-3.5 w-3.5" /> Ocultar
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
