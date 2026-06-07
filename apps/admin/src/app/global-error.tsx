'use client';

import { useEffect } from 'react';
import * as Sentry from '@sentry/nextjs';

// Reports React render errors that escape the root layout to Sentry
// (no-op when DSN is unset). Replaces the root layout, so it ships its own
// <html>/<body>.
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="pt-BR">
      <body style={{ fontFamily: 'sans-serif', padding: '48px', textAlign: 'center' }}>
        <h1 style={{ fontSize: '24px', marginBottom: '12px' }}>Algo deu errado</h1>
        <p style={{ color: '#666', marginBottom: '24px' }}>
          Atualize a página ou tente novamente em instantes.
        </p>
        <button
          onClick={() => reset()}
          style={{
            padding: '10px 20px',
            borderRadius: '8px',
            border: '1px solid #ccc',
            cursor: 'pointer',
          }}
        >
          Tentar novamente
        </button>
      </body>
    </html>
  );
}
