'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createContext, useContext, useState } from 'react';
import type { StoreConfig } from '@fastshopping/ui';

// ─── Store config context ───
const StoreConfigContext = createContext<StoreConfig | null>(null);

export function useStoreConfig(): StoreConfig {
  const config = useContext(StoreConfigContext);
  if (!config) throw new Error('useStoreConfig must be used within Providers');
  return config;
}

interface ProvidersProps {
  children: React.ReactNode;
  storeConfig: StoreConfig;
}

export function Providers({ children, storeConfig }: ProvidersProps) {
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
    <StoreConfigContext.Provider value={storeConfig}>
      <QueryClientProvider client={queryClient}>
        {children}
      </QueryClientProvider>
    </StoreConfigContext.Provider>
  );
}
