'use client';

import { ErrorState } from '@fastshopping/ui';

export default function MinhaContaError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <ErrorState
        message={error.message || 'Não foi possível carregar sua conta. Tente novamente.'}
        onRetry={reset}
      />
    </div>
  );
}
