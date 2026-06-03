import type { ComponentType, ReactNode } from 'react';

type Trend = {
  value: number | null;
  label?: string;
};

interface MetricCardProps {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  icon?: ComponentType<{ className?: string; strokeWidth?: string | number }>;
  iconTone?: 'accent' | 'ink' | 'warning' | 'danger';
  trend?: Trend;
  status?: 'active' | 'warning' | 'error';
}

const ICON_TONES = {
  accent: 'bg-green-50 text-green-700',
  ink: 'bg-ink-100 text-ink-700',
  warning: 'bg-[#FFF4E5] text-[#A66A00]',
  danger: 'bg-[var(--danger-tint)] text-[var(--danger)]',
} as const;

const STATUS_DOTS = {
  active: 'status-active',
  warning: 'status-warning',
  error: 'status-error',
} as const;

export function MetricCard({
  label,
  value,
  sub,
  icon: Icon,
  iconTone = 'accent',
  trend,
  status,
}: MetricCardProps) {
  const hasTrend = trend?.value != null && trend.value !== 0;

  return (
    <article className="card-admin p-5">
      <div className="mb-3 flex items-center justify-between">
        <span className="text-sm font-medium text-ink-500">{label}</span>
        {Icon && (
          <div className={`rounded-xl p-2 ${ICON_TONES[iconTone]}`}>
            <Icon className="h-5 w-5" strokeWidth={1.6} />
          </div>
        )}
      </div>
      <div className="flex items-center gap-2">
        <p className="font-display text-[34px] font-bold tracking-[-0.04em] text-ink-950">{value}</p>
        {status && <span className={`status-dot ${STATUS_DOTS[status]}`} />}
        {hasTrend && (
          <span
            className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 font-mono text-xs font-semibold ${
              trend.value! > 0
                ? 'bg-green-50 text-green-700'
                : 'bg-[var(--danger-tint)] text-[var(--danger)]'
            }`}
            title={trend.label}
          >
            {trend.value! > 0 ? '▲' : '▼'} {Math.abs(trend.value!).toFixed(1)}%
          </span>
        )}
      </div>
      {sub && <p className="eyebrow mt-1">{sub}</p>}
    </article>
  );
}
