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
    status === 'past_due' ? 'text-red-400' : status === 'trialing' ? 'text-amber-400' : 'text-gold';

  if (collapsed) {
    return (
      <div className="flex justify-center py-1" title={`Plano: ${plan}`}>
        <Crown className={`h-3.5 w-3.5 ${statusColor}`} />
      </div>
    );
  }

  return (
    <div
      className={`inline-flex items-center gap-1 px-2 py-0.5 bg-[#C9A84C]/10 border border-[#C9A84C]/20 rounded-full text-[10px] font-semibold ${statusColor}`}
    >
      <Crown className="h-3 w-3" />
      {plan}
    </div>
  );
}
