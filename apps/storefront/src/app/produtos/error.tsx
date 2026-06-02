'use client';

import { ErrorState } from '@fastshopping/ui';

export default function ProductsError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <ErrorState
        message={error.message || 'Não foi possível carregar os produtos. Tente novamente.'}
        onRetry={reset}
      />
    </div>
  );
}
