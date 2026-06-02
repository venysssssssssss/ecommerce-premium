'use client';

import { useAuth } from '@/lib/auth';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { Sidebar } from './Sidebar';
import { MobileSidebar } from './MobileSidebar';
import { OnboardingWizard } from '@/components/onboarding/OnboardingWizard';
import { RouteGuard } from './RouteGuard';
import { getNavItemsForRole } from '@/lib/nav';

export function AuthWrapper({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, loading, user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  const isLoginPage = pathname === '/login' || pathname.startsWith('/login/');

  useEffect(() => {
    if (!loading && !isAuthenticated && !isLoginPage) {
      router.push('/login');
    }
  }, [loading, isAuthenticated, isLoginPage, router]);

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="animate-spin h-8 w-8 border-4 border-blue-600 border-t-transparent rounded-full" />
      </div>
    );
  }

  if (isLoginPage) {
    return <>{children}</>;
  }

  if (!isAuthenticated) {
    return null;
  }

  const visibleItems = getNavItemsForRole(user?.role);

  return (
    <RouteGuard>
      <div className="flex h-screen">
        <a
          href="#main-content"
          className="skip-link sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[200] focus:bg-gold focus:text-[#0A0A0A] focus:px-4 focus:py-2 focus:rounded-lg focus:text-sm focus:font-semibold"
        >
          Pular para conteúdo principal
        </a>

        <Sidebar />
        <MobileSidebar items={visibleItems} />

        <main id="main-content" className="flex-1 overflow-auto p-4 pt-16 md:p-6" role="main" aria-live="polite">
          {children}
        </main>

        <OnboardingWizard />
      </div>
    </RouteGuard>
  );
}
