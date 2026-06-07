import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/**/*.{ts,tsx}',
    '../../packages/ui/src/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        ink: {
          50: '#F8F8FA',
          100: '#F1F1F4',
          200: '#E5E5EA',
          300: '#C9C9D1',
          400: '#9A9AA4',
          500: '#6E6E78',
          600: '#4B4B53',
          700: '#2F2F35',
          900: '#161619',
          950: '#0A0A0B',
          DEFAULT: '#0A0A0B',
        },
        green: {
          50: '#E4FBF1',
          100: '#C2F6DF',
          200: '#8DEEC2',
          300: '#4CE5A0',
          500: '#00E599',
          600: '#00B87C',
          700: '#00875C',
          900: '#06402C',
          DEFAULT: '#00E599',
        },
        accent: {
          DEFAULT: '#00E599',
          press: '#00B87C',
          text: '#00875C',
        },
        // Legacy alias → Signal Green, so un-migrated `text-gold` reads on-brand.
        gold: {
          DEFAULT: '#00E599',
          light: '#4CE5A0',
          dark: '#00B87C',
          500: '#00E599',
        },
        surface: {
          DEFAULT: '#FFFFFF',
          tint: '#F8F8FA',
          elevated: '#FFFFFF',
          black: '#FFFFFF',
          dark: '#F1F1F4',
        },
        border: {
          DEFAULT: '#E5E5EA',
          light: '#F1F1F4',
          strong: '#C9C9D1',
        },
        premium: {
          text: '#0A0A0B',
          muted: '#6E6E78',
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
