'use client';

import { useEffect } from 'react';
import { ErrorState } from '@fastshopping/ui';
import { friendlyAdminError } from '@/lib/friendly-errors';

export default function RootError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex items-center justify-center min-h-[60vh] p-6">
      <ErrorState
        title="Algo deu errado"
        message={friendlyAdminError(error.message, 'Atualize a página ou tente novamente em instantes.')}
        onRetry={reset}
      />
    </div>
  );
}
