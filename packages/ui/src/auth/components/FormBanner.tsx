import React from 'react';
import { AuthIcons } from '../icons';

interface FormBannerProps {
  children: React.ReactNode;
  variant?: 'error' | 'success';
}

/** Inline form-level banner (error/success) with role alert/status. */
export function FormBanner({ children, variant = 'error' }: FormBannerProps) {
  return (
    <div
      className={`banner swap ${variant === 'success' ? 'success' : ''}`}
      role={variant === 'error' ? 'alert' : 'status'}
    >
      {variant === 'success' ? <AuthIcons.check /> : <AuthIcons.alert />}
      <span>{children}</span>
    </div>
  );
}
