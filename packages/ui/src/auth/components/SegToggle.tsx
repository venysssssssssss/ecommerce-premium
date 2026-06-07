import React from 'react';

export type AuthMode = 'login' | 'register';

interface SegToggleProps {
  mode: AuthMode;
  onChange: (mode: AuthMode) => void;
  loginLabel?: string;
  registerLabel?: string;
  style?: React.CSSProperties;
  className?: string;
}

/** Accessible segmented login/register toggle with sliding thumb. */
export function SegToggle({
  mode, onChange, loginLabel = 'Entrar', registerLabel = 'Criar conta', style, className,
}: SegToggleProps) {
  const isReg = mode === 'register';
  return (
    <div className={`seg ${isReg ? 'register' : ''} ${className ?? ''}`} style={style} role="tablist" aria-label="Modo de autenticação">
      <span className="seg-thumb" aria-hidden="true" />
      <button type="button" className={!isReg ? 'active' : ''} onClick={() => onChange('login')} role="tab" aria-selected={!isReg}>
        {loginLabel}
      </button>
      <button type="button" className={isReg ? 'active' : ''} onClick={() => onChange('register')} role="tab" aria-selected={isReg}>
        {registerLabel}
      </button>
    </div>
  );
}
