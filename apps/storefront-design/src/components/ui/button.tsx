'use client';

import { cn } from '@fastshopping/ui';
import { type ButtonHTMLAttributes, forwardRef } from 'react';

const variants = {
  primary:
    'bg-gradient-gold text-surface-black font-semibold hover:shadow-gold hover:brightness-110 active:brightness-90',
  secondary:
    'border border-gold/50 text-gold hover:bg-gold/10 hover:border-gold',
  ghost:
    'text-premium-muted hover:text-premium-text hover:bg-surface',
  whatsapp:
    'bg-[#25D366] text-white font-semibold hover:bg-[#1ea952] hover:shadow-lg hover:shadow-[#25D366]/20',
  danger:
    'bg-danger/10 text-danger border border-danger/20 hover:bg-danger/20',
} as const;

const sizes = {
  sm: 'px-3 py-1.5 text-sm rounded-lg',
  md: 'px-5 py-2.5 text-sm rounded-xl',
  lg: 'px-6 py-3 text-base rounded-xl',
  xl: 'px-8 py-4 text-lg rounded-2xl',
} as const;

type Variant = keyof typeof variants;
type Size = keyof typeof sizes;

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', children, ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={cn(
          'inline-flex items-center justify-center gap-2 font-medium',
          'transition-all duration-200',
          'disabled:opacity-50 disabled:cursor-not-allowed',
          'focus:outline-none focus:ring-2 focus:ring-gold/40',
          variants[variant],
          sizes[size],
          className
        )}
        {...props}
      >
        {children}
      </button>
    );
  }
);

Button.displayName = 'Button';
