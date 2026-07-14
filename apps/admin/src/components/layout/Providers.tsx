'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';
import { AuthProvider, useAuth } from '@/lib/auth';
import { ToastProvider } from '@/hooks/useToast';
import { ToastContainer } from '@/components/ui/ToastContainer';
import { PermissionProvider, type Role } from '@/hooks/usePermission';
import { HotkeysProvider } from '@/hooks/useHotkeys';
import { CommandPalette } from '@/components/ui/CommandPalette';
import { TourProvider } from '@/components/tour/TourProvider';
import { PlanProvider } from '@/hooks/usePlanAccess';

function PermissionScope({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const role = (user?.role as Role) || 'customer';
  return <PermissionProvider role={role}>{children}</PermissionProvider>;
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30 * 1000,
            retry: 1,
          },
        },
      })
  );

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <PermissionScope>
          <ToastProvider>
            <HotkeysProvider>
              <PlanProvider>
                <TourProvider>
                  {children}
                </TourProvider>
                <CommandPalette />
              </PlanProvider>
              <ToastContainer />
            </HotkeysProvider>
          </ToastProvider>
        </PermissionScope>
      </AuthProvider>
    </QueryClientProvider>
  );
}
