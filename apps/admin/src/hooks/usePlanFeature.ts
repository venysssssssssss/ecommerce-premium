'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';

interface TenantPlanFeatures {
  features?: Record<string, unknown>;
  plan_slug?: string;
  subscription_status?: string;
}

function featureEnabled(value: unknown): boolean {
  if (value === true) return true;
  if (typeof value === 'number') return value !== 0;
  if (typeof value === 'string') return value.length > 0 && value !== 'false';
  return false;
}

export function usePlanFeature(flag: string) {
  const query = useQuery<{ data: TenantPlanFeatures }>({
    queryKey: ['admin', 'tenant'],
    queryFn: () => api.get('/admin/tenant'),
    staleTime: 60_000,
    retry: 1,
  });

  const rawValue = query.data?.data?.features?.[flag];

  return {
    enabled: featureEnabled(rawValue),
    value: rawValue,
    isLoading: query.isLoading,
    error: query.error,
    planSlug: query.data?.data?.plan_slug,
    subscriptionStatus: query.data?.data?.subscription_status,
  };
}
