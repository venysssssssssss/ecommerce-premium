'use client';

import { cn } from '@fastshopping/ui';
import { type ButtonHTMLAttributes, forwardRef } from 'react';

const variants = {
  solid:
    'btn-accent',
  ghost:
    'btn-ghost',
  link:
    'btn-link',
  whatsapp:
    'bg-whatsapp text-white font-mono text-xs tracking-wider uppercase font-semibold hover:bg-whatsapp-press hover:shadow-lg hover:shadow-whatsapp/20',
  danger:
    'bg-danger/10 text-danger border border-danger/20 hover:bg-danger/20 font-mono text-xs tracking-wider uppercase',
} as const;

const sizes = {
  sm: 'px-4 py-2 text-[11px]',
  md: 'px-6 py-3 text-[12px]',
  lg: 'px-8 py-4 text-[13px]',
  xl: 'px-10 py-5 text-[14px]',
} as const;

type Variant = keyof typeof variants;
type Size = keyof typeof sizes;

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  fullWidth?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'solid', size = 'md', fullWidth, children, ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={cn(
          'inline-flex items-center justify-center gap-2',
          'transition-all duration-200',
          'disabled:opacity-50 disabled:cursor-not-allowed',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 focus-visible:ring-offset-2 focus-visible:ring-offset-paper',
          variants[variant],
          // Only apply sizes to non-CSS-class variants
          variant !== 'link' && sizes[size],
          fullWidth && 'w-full',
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
