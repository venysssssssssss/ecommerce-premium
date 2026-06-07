import React from 'react';
import { AuthIcons } from '../icons';

export interface AuthFieldProps {
  id: string;
  label: string;
  type?: string;
  value: string;
  onChange?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onBlur?: (e: React.FocusEvent<HTMLInputElement>) => void;
  placeholder?: string;
  autoComplete?: string;
  name?: string;
  error?: string;
  valid?: boolean;
  /** Trailing control (e.g. eye toggle). */
  tail?: React.ReactNode;
  /** Reserve space for an eye button + shift the valid tick. */
  hasEye?: boolean;
  inputRef?: React.Ref<HTMLInputElement>;
  tabIndex?: number;
  disabled?: boolean;
}

/**
 * Form field with inline validation: floating valid-tick, optional trailing
 * control, collapsible error message. Presentational + a11y wired
 * (`aria-invalid`, `aria-describedby`).
 */
export function AuthField({
  id, label, type = 'text', value, onChange, onBlur, placeholder,
  autoComplete, name, error, valid, tail, hasEye, inputRef, tabIndex, disabled,
}: AuthFieldProps) {
  const errId = `${id}-error`;
  const showValid = Boolean(valid) && !error;
  return (
    <div className={`field ${hasEye ? 'has-eye' : ''}`}>
      <label htmlFor={id}>{label}</label>
      <div className="inwrap">
        <input
          id={id}
          name={name ?? id}
          ref={inputRef}
          type={type}
          value={value}
          onChange={onChange}
          onBlur={onBlur}
          placeholder={placeholder}
          autoComplete={autoComplete}
          tabIndex={tabIndex}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errId : undefined}
          className={`input ${tail || hasEye ? 'has-tail' : ''} ${error ? 'invalid' : ''} ${showValid ? 'valid' : ''}`}
        />
        <span className={`valid-tick ${showValid ? 'show' : ''}`} aria-hidden="true"><AuthIcons.check /></span>
        {tail}
      </div>
      <div id={errId} className={`err-msg ${error ? 'show' : ''}`} role={error ? 'alert' : undefined}>
        <AuthIcons.alert />{error}
      </div>
    </div>
  );
}
