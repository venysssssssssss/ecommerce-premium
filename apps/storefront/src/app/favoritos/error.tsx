'use client';

import { ErrorState } from '@fastshopping/ui';

export default function FavoritosError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <ErrorState
        message={error.message || 'Não foi possível carregar seus favoritos. Tente novamente.'}
        onRetry={reset}
      />
    </div>
  );
}
