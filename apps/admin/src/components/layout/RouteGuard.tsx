'use client';

import { useAuth } from '@/lib/auth';
import { getPlanGateForPath } from '@/lib/nav';
import { canAccessRoute } from '@/lib/rbac';
import { usePlanAccess } from '@/hooks/usePlanAccess';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';

export function RouteGuard({ children }: { children: React.ReactNode }) {
  const { user, loading, isAuthenticated } = useAuth();
  const { features, isLoading: planLoading, openPlanBlock } = usePlanAccess();
  const pathname = usePathname();
  const router = useRouter();

  const isLoginPage = pathname === '/login' || pathname.startsWith('/login/');

  useEffect(() => {
    if (loading || isLoginPage || !isAuthenticated) return;
    if (!canAccessRoute(user?.role, pathname)) {
      router.replace('/403');
    }
  }, [loading, isLoginPage, isAuthenticated, user?.role, pathname, router]);

  useEffect(() => {
    if (loading || planLoading || isLoginPage || !isAuthenticated) return;
    const gate = getPlanGateForPath(pathname, features);
    if (gate) {
      openPlanBlock({
        feature: gate.planFeature,
        label: gate.label,
        reason: gate.planReason,
        redirectHomeOnClose: true,
      });
    }
  }, [features, isAuthenticated, isLoginPage, loading, openPlanBlock, pathname, planLoading]);

  if (loading || planLoading) return null;
  if (!isLoginPage && isAuthenticated && !canAccessRoute(user?.role, pathname)) {
    return null;
  }
  if (!isLoginPage && isAuthenticated && getPlanGateForPath(pathname, features)) {
    return null;
  }

  return <>{children}</>;
}
