import React from 'react';
import { AuthIcons } from '../icons';

export type SubmitStatus = 'idle' | 'loading' | 'success';

interface SubmitButtonProps {
  status?: SubmitStatus;
  label: string;
  loadingLabel?: string;
  successLabel?: string;
  /** Leading icon for the idle state. Defaults to login arrow. */
  icon?: React.ReactNode;
  disabled?: boolean;
  tabIndex?: number;
}

/** Pill submit button with idle / loading (spinner) / success (check-pop). */
export function SubmitButton({
  status = 'idle', label, loadingLabel, successLabel, icon, disabled, tabIndex,
}: SubmitButtonProps) {
  return (
    <button
      type="submit"
      className={`submit ${status === 'loading' ? 'loading' : ''} ${status === 'success' ? 'success' : ''}`}
      disabled={disabled || status !== 'idle'}
      tabIndex={tabIndex}
      aria-busy={status === 'loading'}
    >
      {status === 'idle' && (
        <span className="s-label">{icon ?? <AuthIcons.login />}{label}</span>
      )}
      {status === 'loading' && (
        <span className="s-label"><span className="spinner" />{loadingLabel ?? 'Carregando...'}</span>
      )}
      {status === 'success' && (
        <span className="s-label"><AuthIcons.check className="check-pop" />{successLabel ?? 'Pronto!'}</span>
      )}
    </button>
  );
}
