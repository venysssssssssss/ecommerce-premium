import { BrandPanel } from '@fastshopping/ui';

/** Shared admin brand/data panel for all auth screens (login/forgot/reset). */
export function AdminBrand() {
  return (
    <BrandPanel
      eyebrow="Painel administrativo"
      headline={<>O sistema operacional do <span className="hl">lucro</span>.</>}
      sub="Pagamentos, campanhas e canais num só lugar — devolvidos em forma de decisão."
      metric={{ label: 'Receita · últimos 30 dias', value: 'R$ 184.920', delta: '+12,4% vs. período anterior', live: true }}
      spark
      kpis={[
        { label: 'Margem', value: '28,6%', delta: '▲ 3,1pp', trend: 'up' },
        { label: 'Ticket médio', value: 'R$ 142', delta: '▼ 1,8%', trend: 'down' },
        { label: 'Pedidos', value: '1.302', delta: '▲ 9,7%', trend: 'up' },
      ]}
      quote={'"Cada número tem um próximo passo."'}
      version="v2.0 · 2026"
    />
  );
}
