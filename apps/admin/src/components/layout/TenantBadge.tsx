'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Crown } from 'lucide-react';
import { api } from '@/lib/api';

interface TenantBadgeProps {
  collapsed?: boolean;
  variant?: 'default' | 'sidebar';
}

interface TenantData {
  plan: string;
  subscription_status: string;
}

export function TenantBadge({ collapsed = false, variant = 'default' }: TenantBadgeProps) {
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
      <Link href="/plano" className="flex justify-center py-1" title={`Plano: ${plan}`}>
        <Crown className={`h-3.5 w-3.5 ${statusColor}`} strokeWidth={1.6} />
      </Link>
    );
  }

  if (variant === 'sidebar') {
    return (
      <Link
        href="/plano"
        className={`admin-surface flex h-8 max-w-full items-center gap-2 rounded-lg border border-[var(--border)] px-2.5 text-[10.5px] font-semibold leading-none shadow-sm ${statusColor} hover:border-accent/50 transition-colors`}
        title={`Plano: ${plan}`}
      >
        <Crown className="h-3.5 w-3.5 shrink-0" strokeWidth={1.6} />
        <span className="min-w-0 truncate">Plano {plan}</span>
      </Link>
    );
  }

  return (
    <Link
      href="/plano"
      className={`admin-surface inline-flex h-9 shrink-0 items-center gap-1 rounded-full border border-[var(--border)] px-3 text-[10px] font-semibold leading-none shadow-sm ${statusColor} hover:border-accent/50 transition-colors`}
    >
      <Crown className="h-3 w-3 shrink-0" strokeWidth={1.6} />
      <span className="whitespace-nowrap">{plan}</span>
    </Link>
  );
}
