'use client';

import { ErrorState } from '@fastshopping/ui';

export default function CadastroError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <ErrorState
        message={error.message || 'Ocorreu um erro inesperado. Tente novamente.'}
        onRetry={reset}
      />
    </div>
  );
}
