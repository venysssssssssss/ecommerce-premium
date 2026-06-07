'use client';

import { useAuth } from '@/lib/auth';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { Sidebar } from './Sidebar';
import { MobileSidebar } from './MobileSidebar';
import { RouteGuard } from './RouteGuard';
import { getNavItemsForRole } from '@/lib/nav';
import { Topbar } from './Topbar';
import { EmailVerificationBanner } from './EmailVerificationBanner';

export function AuthWrapper({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, loading, user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  const isBypassPage = pathname === '/login' || pathname.startsWith('/login/') || pathname.startsWith('/auth/');

  useEffect(() => {
    if (!loading && !isAuthenticated && !isBypassPage) {
      router.push('/login');
    }
  }, [loading, isAuthenticated, isBypassPage, router]);

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="animate-spin h-8 w-8 border-4 border-green-600 border-t-transparent rounded-full" />
      </div>
    );
  }

  if (isBypassPage) {
    return <>{children}</>;
  }

  if (!isAuthenticated) {
    return null;
  }

  const visibleItems = getNavItemsForRole(user?.role);

  return (
    <RouteGuard>
      <div className="flex h-screen bg-ink-50">
        <Sidebar />
        <MobileSidebar items={visibleItems} />

        <main id="main-content" className="flex-1 overflow-auto" role="main" aria-live="polite">
          <EmailVerificationBanner />
          <Topbar />
          <div className="p-4 md:p-6">
            {children}
          </div>
        </main>
      </div>
    </RouteGuard>
  );
}
