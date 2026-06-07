import React from 'react';
import { AuthIcons } from '../icons';

export type SocialProvider = 'google' | 'apple';

interface SocialButtonsProps {
  onProvider: (provider: SocialProvider) => void;
  /** Provider currently loading (disables both, shows on the active one). */
  loadingProvider?: SocialProvider | null;
  /** Hide a provider (e.g. Apple behind a flag). */
  providers?: SocialProvider[];
  disabled?: boolean;
}

const LABEL: Record<SocialProvider, string> = { google: 'Google', apple: 'Apple' };

/** Google + Apple social login buttons (brand SVGs). */
export function SocialButtons({
  onProvider, loadingProvider = null, providers = ['google', 'apple'], disabled,
}: SocialButtonsProps) {
  return (
    <div className="social">
      {providers.map((p) => {
        const Icon = AuthIcons[p];
        const isLoading = loadingProvider === p;
        return (
          <button
            key={p}
            type="button"
            className="social-btn"
            onClick={() => onProvider(p)}
            disabled={disabled || loadingProvider !== null}
            aria-label={`Continuar com ${LABEL[p]}`}
          >
            {isLoading ? <span className="spinner" aria-hidden="true" /> : <Icon />}
            {LABEL[p]}
          </button>
        );
      })}
    </div>
  );
}
