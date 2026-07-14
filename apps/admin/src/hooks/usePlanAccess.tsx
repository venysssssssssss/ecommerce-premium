'use client';

import { createContext, useContext, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { canUsePlanFeature } from '@/lib/nav';
import { ConfirmModal } from '@/components/ui/ConfirmModal';

interface TenantPlanData {
  features?: Record<string, unknown>;
  plan?: string;
  plan_slug?: string;
  subscription_status?: string;
}

interface PlanBlock {
  feature?: string;
  label: string;
  reason?: string;
  redirectHomeOnClose?: boolean;
}

interface PlanAccessContextValue {
  features: Record<string, unknown>;
  planName?: string;
  planSlug?: string;
  subscriptionStatus?: string;
  isLoading: boolean;
  canUse: (flag?: string) => boolean;
  openPlanBlock: (block: PlanBlock) => void;
}

const PlanAccessContext = createContext<PlanAccessContextValue | null>(null);

export function PlanProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [blocked, setBlocked] = useState<PlanBlock | null>(null);
  const query = useQuery<{ data: TenantPlanData }>({
    queryKey: ['admin', 'tenant'],
    queryFn: () => api.get('/admin/tenant'),
    staleTime: 60_000,
    retry: 1,
  });

  const tenant = query.data?.data;
  const features = tenant?.features ?? {};

  const value = useMemo<PlanAccessContextValue>(
    () => ({
      features,
      planName: tenant?.plan,
      planSlug: tenant?.plan_slug,
      subscriptionStatus: tenant?.subscription_status,
      isLoading: query.isLoading,
      canUse: (flag?: string) => canUsePlanFeature(features, flag),
      openPlanBlock: setBlocked,
    }),
    [features, query.isLoading, tenant?.plan, tenant?.plan_slug, tenant?.subscription_status],
  );

  function closeAndGoHome() {
    const shouldRedirect = blocked?.redirectHomeOnClose;
    setBlocked(null);
    if (shouldRedirect) router.push('/');
  }

  function goToPlans() {
    setBlocked(null);
    router.push('/assinatura');
  }

  const description = blocked
    ? `${blocked.reason || `${blocked.label} não está disponível no plano atual.`} Plano atual: ${tenant?.plan || tenant?.plan_slug || 'não identificado'}.`
    : '';

  return (
    <PlanAccessContext.Provider value={value}>
      {children}
      <ConfirmModal
        open={!!blocked}
        title="Recurso indisponível no plano atual"
        description={description}
        cancelLabel="Fechar"
        confirmLabel="Mudar plano"
        variant="warning"
        onCancel={closeAndGoHome}
        onConfirm={goToPlans}
      />
    </PlanAccessContext.Provider>
  );
}

export function usePlanAccess() {
  const context = useContext(PlanAccessContext);
  if (!context) {
    throw new Error('usePlanAccess must be used within PlanProvider');
  }
  return context;
}
