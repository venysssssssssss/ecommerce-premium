'use client';

import { useEffect } from 'react';
import { ErrorState } from '@thuram/ui';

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
        message={error.message || 'Ocorreu um erro inesperado.'}
        onRetry={reset}
      />
    </div>
  );
}
