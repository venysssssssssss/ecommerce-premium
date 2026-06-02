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
    <ErrorState
      title="Erro ao carregar produtos"
      message={error.message || 'Ocorreu um erro inesperado ao carregar a lista de produtos.'}
      onRetry={reset}
    />
  );
}
