'use client';

import React, { useState } from 'react';
import { AuthField, AuthFieldProps } from './AuthField';
import { AuthIcons } from '../icons';

type PasswordFieldProps = Omit<AuthFieldProps, 'type' | 'tail' | 'hasEye'>;

/** Password field composing AuthField + visibility toggle (a11y label). */
export function PasswordField(props: PasswordFieldProps) {
  const [show, setShow] = useState(false);
  const eye = (
    <button
      type="button"
      className="tail-btn"
      tabIndex={-1}
      onClick={() => setShow((s) => !s)}
      aria-label={show ? 'Esconder senha' : 'Mostrar senha'}
    >
      {show ? <AuthIcons.eyeoff /> : <AuthIcons.eye />}
    </button>
  );
  return <AuthField {...props} type={show ? 'text' : 'password'} hasEye tail={eye} />;
}
