'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';

interface UsageBarProps {
  collapsed?: boolean;
}

interface TenantUsage {
  usage: { products: number; orders_this_month: number; users: number; stores: number };
  limits: {
    max_products: number;
    max_orders_month: number;
    max_users: number;
    max_stores: number;
  };
}

export function UsageBar({ collapsed = false }: UsageBarProps) {
  const { data } = useQuery({
    queryKey: ['tenant'],
    queryFn: () => api.get<{ data: TenantUsage }>('/admin/tenant'),
    staleTime: 60_000,
    retry: 1,
  });

  const usage = data?.data?.usage;
  const limits = data?.data?.limits;

  const items = [
    { label: 'Produtos', used: usage?.products ?? 0, limit: limits?.max_products ?? 100 },
    { label: 'Pedidos/mês', used: usage?.orders_this_month ?? 0, limit: limits?.max_orders_month ?? 500 },
    { label: 'Usuários', used: usage?.users ?? 0, limit: limits?.max_users ?? 3 },
  ];

  const anyOver80 = items.some((i) => i.limit > 0 && i.used / i.limit > 0.8);

  if (collapsed) return null;

  return (
    <div className="px-4 py-3 space-y-2">
      <p className="text-[10px] font-semibold text-[#A0A0A0] uppercase tracking-wider mb-2">
        Uso do Plano
      </p>
      {items.map((item) => {
        const pct = item.limit > 0 ? Math.min((item.used / item.limit) * 100, 100) : 0;
        return (
          <div key={item.label} className="space-y-1">
            <div className="flex justify-between text-[10px]">
              <span className="text-[#A0A0A0]">{item.label}</span>
              <span className="text-[#F5F5F5] font-medium">
                {item.used} / {item.limit}
              </span>
            </div>
            <div className="h-1 bg-[#242424] rounded-full overflow-hidden">
              <div
                className="h-full rounded-full transition-all"
                style={{
                  width: `${pct}%`,
                  background:
                    pct > 80
                      ? 'linear-gradient(90deg, #ef4444, #f59e0b)'
                      : 'linear-gradient(90deg, #C9A84C, #D4B96A)',
                }}
              />
            </div>
          </div>
        );
      })}
      {anyOver80 && (
        <Link
          href="/configuracoes?tab=plano"
          className="block text-[10px] text-gold hover:underline mt-1"
        >
          Fazer upgrade →
        </Link>
      )}
    </div>
  );
}
