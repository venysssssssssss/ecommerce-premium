'use client';

import { useQuery } from '@tanstack/react-query';
import { Crown } from 'lucide-react';
import { api } from '@/lib/api';

interface TenantBadgeProps {
  collapsed?: boolean;
}

interface TenantData {
  plan: string;
  subscription_status: string;
}

export function TenantBadge({ collapsed = false }: TenantBadgeProps) {
  const { data } = useQuery({
    queryKey: ['tenant'],
    queryFn: () => api.get<{ data: TenantData }>('/admin/tenant'),
    staleTime: 60_000,
    retry: 1,
  });

  const plan = data?.data?.plan || 'Starter';
  const status = data?.data?.subscription_status;
  const statusColor =
    status === 'past_due' ? 'text-[var(--danger)]' : status === 'trialing' ? 'text-[var(--warning)]' : 'text-green-700';

  if (collapsed) {
    return (
      <div className="flex justify-center py-1" title={`Plano: ${plan}`}>
        <Crown className={`h-3.5 w-3.5 ${statusColor}`} strokeWidth={1.6} />
      </div>
    );
  }

  return (
    <div
      className={`admin-surface inline-flex items-center gap-1 rounded-full border border-[var(--border)] px-2.5 py-1 text-[10px] font-semibold shadow-sm ${statusColor}`}
    >
      <Crown className="h-3 w-3" strokeWidth={1.6} />
      {plan}
    </div>
  );
}
