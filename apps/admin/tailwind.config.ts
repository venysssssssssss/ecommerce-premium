import type { Config } from 'tailwindcss';
// Direct file import (not the package barrel) — tailwind/jiti cannot resolve
// extensionless relative imports across the barrel's mixed TS/CSS exports.
import { FastShoppingBrand } from '../../packages/ui/src/brand/fastshopping';

// Palette bound to the brand book single source (packages/ui).
const inkScale = FastShoppingBrand.colors.inkScale;
const greenScale = FastShoppingBrand.colors.greenScale;

const config: Config = {
  content: [
    './src/**/*.{ts,tsx}',
    '../../packages/ui/src/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        ink: {
          ...inkScale,
          DEFAULT: inkScale[950],
        },
        green: {
          ...greenScale,
          DEFAULT: greenScale[500],
        },
        accent: {
          DEFAULT: greenScale[500],
          press: greenScale[600],
          text: greenScale[700],
        },
        surface: {
          DEFAULT: '#FFFFFF',
          tint: inkScale[50],
          elevated: '#FFFFFF',
          black: '#FFFFFF',
          dark: inkScale[100],
        },
        border: {
          DEFAULT: inkScale[200],
          light: inkScale[100],
          strong: inkScale[300],
        },
        premium: {
          text: inkScale[950],
          muted: inkScale[500],
        },
      },
      fontFamily: {
        display: ['Bricolage Grotesque', 'system-ui', 'sans-serif'],
        sans: ['Hanken Grotesk', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'monospace'],
      },
      borderRadius: {
        sm: 'var(--r-sm)',
        md: 'var(--r-md)',
        lg: 'var(--r-lg)',
        xl: 'var(--r-xl)',
        pill: 'var(--r-pill)',
      },
      boxShadow: {
        sm: 'var(--shadow-sm)',
        md: 'var(--shadow-md)',
        lg: 'var(--shadow-lg)',
      },
    },
  },
  plugins: [],
};

export default config;
