'use client';

import { ErrorState } from '@fastshopping/ui';

export default function CheckoutError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <ErrorState
        message={error.message || 'Não foi possível carregar o checkout. Tente novamente.'}
        onRetry={reset}
      />
    </div>
  );
}
