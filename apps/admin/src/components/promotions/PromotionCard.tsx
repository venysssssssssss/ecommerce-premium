'use client';

import { Tag, Zap, Percent, Gift, Truck, Pencil, Trash2, Eye, CalendarClock } from 'lucide-react';

export interface Promotion {
  id: string;
  name: string;
  description: string;
  type: 'percentage_discount' | 'fixed_discount' | 'free_shipping' | 'buy_x_get_y';
  discount_value: number;
  coupon_code: string;
  is_active: boolean;
  starts_at: string;
  ends_at: string;
  usage_count: number;
  usage_limit_total: number;
  priority: number;
  stackable: boolean;
  min_cart_total: number;
  created_at: string;
}

const TYPE_CONFIG: Record<string, { label: string; color: string; icon: React.ComponentType<{ className?: string }>; tint: string; border: string }> = {
  percentage_discount: {
    label: 'Desconto %',
    color: 'var(--accent-text)',
    icon: Percent,
    tint: 'color-mix(in srgb, var(--accent) 8%, transparent)',
    border: 'color-mix(in srgb, var(--accent) 20%, transparent)',
  },
  fixed_discount: {
    label: 'Valor Fixo',
    color: '#3B82F6',
    icon: Tag,
    tint: 'color-mix(in srgb, #3B82F6 8%, transparent)',
    border: 'color-mix(in srgb, #3B82F6 20%, transparent)',
  },
  free_shipping: {
    label: 'Frete Grátis',
    color: 'var(--accent-text)',
    icon: Truck,
    tint: 'color-mix(in srgb, var(--accent) 8%, transparent)',
    border: 'color-mix(in srgb, var(--accent) 20%, transparent)',
  },
  buy_x_get_y: {
    label: 'Compre X Leve Y',
    color: 'var(--warning)',
    icon: Gift,
    tint: 'color-mix(in srgb, var(--warning) 8%, transparent)',
    border: 'color-mix(in srgb, var(--warning) 20%, transparent)',
  },
};

function formatDiscount(promo: Promotion): string {
  if (promo.type === 'percentage_discount') return `${promo.discount_value}% OFF`;
  if (promo.type === 'fixed_discount') return `R$ ${promo.discount_value.toFixed(2)} OFF`;
  if (promo.type === 'free_shipping') return 'Frete Grátis';
  return `Compre X Leve Y`;
}

function getStatusLabel(promo: Promotion): { label: string; bg: string; text: string } {
  const now = new Date();
  const start = promo.starts_at ? new Date(promo.starts_at) : null;
  const end = promo.ends_at ? new Date(promo.ends_at) : null;

  if (!promo.is_active) return { label: 'Inativa', bg: 'var(--ink-100)', text: 'var(--ink-500)' };
  if (start && now < start) return { label: 'Agendada', bg: 'var(--warning-tint)', text: 'var(--warning)' };
  if (end && now > end) return { label: 'Expirada', bg: 'var(--danger-tint)', text: 'var(--danger)' };
  return { label: 'Ativa', bg: 'var(--green-50)', text: 'var(--green-700)' };
}

interface PromotionCardProps {
  promotion: Promotion;
  onEdit: (p: Promotion) => void;
  onDelete: (id: string) => void;
  onPreview: (p: Promotion) => void;
}

export function PromotionCard({ promotion: p, onEdit, onDelete, onPreview }: PromotionCardProps) {
  const config = TYPE_CONFIG[p.type] || TYPE_CONFIG.percentage_discount;
  const status = getStatusLabel(p);
  const Icon = config.icon;

  return (
    <div
      className="card-admin p-5 hover:shadow-md transition-all duration-200 group cursor-pointer"
      style={{
        background: `linear-gradient(135deg, var(--surface) 0%, ${config.tint} 100%)`,
        borderColor: config.border,
      }}
    >
      {/* Header */}
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-2">
          <div
            className="w-9 h-9 rounded-lg flex items-center justify-center"
            style={{ background: config.tint }}
          >
            <span style={{ color: config.color }}><Icon className="h-4 w-4" /></span>
          </div>
          <div>
            <p className="text-sm font-semibold leading-tight">{p.name}</p>
            <p className="text-[10.5px] uppercase tracking-wide font-medium" style={{ color: config.color }}>
              {config.label}
            </p>
          </div>
        </div>
        <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          <button
            onClick={(e) => { e.stopPropagation(); onPreview(p); }}
            className="p-1.5 text-ink-500 hover:text-green-700 transition-colors"
            title="Preview"
            aria-label="Pré-visualizar promoção"
          >
            <Eye className="h-4 w-4" />
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); onEdit(p); }}
            className="p-1.5 text-ink-500 hover:text-green-700 transition-colors"
            title="Editar"
            aria-label="Editar promoção"
          >
            <Pencil className="h-4 w-4" />
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); if (confirm('Excluir promoção?')) onDelete(p.id); }}
            className="p-1.5 text-ink-500 hover:text-[var(--danger)] transition-colors"
            title="Excluir"
            aria-label="Excluir promoção"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Discount value */}
      <div className="mb-3">
        <p className="text-xl font-bold" style={{ color: config.color }}>
          {formatDiscount(p)}
        </p>
        {p.description && (
          <p className="text-xs text-ink-500 mt-0.5 line-clamp-1">{p.description}</p>
        )}
      </div>

      {/* Meta */}
      <div className="flex flex-wrap items-center gap-2 mb-3">
        {p.coupon_code && (
          <code className="text-xs font-mono bg-ink-50 border border-ink-200 rounded px-2 py-0.5 text-green-700">
            {p.coupon_code}
          </code>
        )}
        <span
          className="text-xs px-2 py-0.5 rounded-full font-medium border"
          style={{ background: status.bg, color: status.text, borderColor: status.text + '20' }}
        >
          {status.label}
        </span>
        {p.stackable && (
          <span className="text-xs px-2 py-0.5 rounded-full bg-ink-100 text-ink-500 border border-ink-200">
            Acumulável
          </span>
        )}
      </div>

      {/* Usage */}
      <div className="flex items-center justify-between text-xs text-ink-500 mb-2">
        <span>Uso: {p.usage_count}{p.usage_limit_total > 0 ? ` / ${p.usage_limit_total}` : ''}</span>
        <span>Prioridade: {p.priority}</span>
      </div>

      {/* Validity */}
      {(p.starts_at || p.ends_at) && (
        <div className="flex items-center gap-1.5 text-[10.5px] text-ink-400">
          <CalendarClock className="h-3 w-3" />
          {p.starts_at ? new Date(p.starts_at).toLocaleDateString('pt-BR') : '--'}
          <span>a</span>
          {p.ends_at ? new Date(p.ends_at).toLocaleDateString('pt-BR') : '--'}
        </div>
      )}

      {/* Min cart */}
      {p.min_cart_total > 0 && (
        <p className="text-[10.5px] text-ink-400 mt-1">
          Pedido mínimo: {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(p.min_cart_total)}
        </p>
      )}
    </div>
  );
}

// ── Grid layout ─────────────────────────────────────────────

interface PromotionGridProps {
  promotions: Promotion[];
  onEdit: (p: Promotion) => void;
  onDelete: (id: string) => void;
  onPreview: (p: Promotion) => void;
}

export function PromotionGrid({ promotions, onEdit, onDelete, onPreview }: PromotionGridProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {promotions.map((p) => (
        <PromotionCard
          key={p.id}
          promotion={p}
          onEdit={onEdit}
          onDelete={onDelete}
          onPreview={onPreview}
        />
      ))}
    </div>
  );
}
