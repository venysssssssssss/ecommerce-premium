import type { Config } from 'tailwindcss';
// Direct file import (not the package barrel) — tailwind/jiti cannot resolve
// extensionless relative imports across the barrel's mixed TS/CSS exports.
import { FastShoppingBrand } from '../../packages/ui/src/brand/fastshopping';

const brand = FastShoppingBrand.colors;

const config: Config = {
  content: [
    './src/**/*.{ts,tsx}',
    '../../packages/ui/src/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        // All colors reference CSS custom properties injected by layout.tsx
        paper:       'var(--paper)',
        'paper-2':   'var(--paper-2)',
        card:        'var(--card)',
        ink:         'var(--ink)',
        'ink-2':     'var(--ink-2)',
        mute:        'var(--mute)',
        accent:      'var(--accent)',
        'accent-soft': 'var(--accent-soft)',
        'accent-ink': 'var(--accent-ink)',
        alert:       'var(--alert)',
        // Semantic aliases
        hair:        'var(--hair)',
        'hair-strong': 'var(--hair-strong)',
        // Status (theme-independent)
        success:     '#22C55E',
        warning:     '#F59E0B',
        danger:      '#EF4444',
        // Platform brand colors (canonical: packages/ui brand/fastshopping.ts)
        whatsapp:      brand.whatsapp,
        'whatsapp-press': brand.whatsappPress,
      },
      fontFamily: {
        display: ['var(--font-display)'],
        body:    ['var(--font-body)'],
        mono:    ['var(--font-mono)'],
      },
      borderRadius: {
        theme: 'var(--radius)',
      },
      boxShadow: {
        'soft':    '0 2px 8px rgba(0,0,0,0.08)',
        'card':    '0 2px 12px rgba(0,0,0,0.06)',
        'premium': '0 4px 24px rgba(0,0,0,0.08)',
      },
      maxWidth: {
        wrap: '1280px',
      },
      spacing: {
        'wrap-px': '36px',
      },
    },
  },
  plugins: [],
};

export default config;
