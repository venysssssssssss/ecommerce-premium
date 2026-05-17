'use client';

import { useAuth } from '@/lib/auth';
import { canAccessRoute } from '@/lib/rbac';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';

export function RouteGuard({ children }: { children: React.ReactNode }) {
  const { user, loading, isAuthenticated } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  const isLoginPage = pathname === '/login' || pathname.startsWith('/login/');

  useEffect(() => {
    if (loading || isLoginPage || !isAuthenticated) return;
    if (!canAccessRoute(user?.role, pathname)) {
      router.replace('/403');
    }
  }, [loading, isLoginPage, isAuthenticated, user?.role, pathname, router]);

  if (loading) return null;
  if (!isLoginPage && isAuthenticated && !canAccessRoute(user?.role, pathname)) {
    return null;
  }

  return <>{children}</>;
}
