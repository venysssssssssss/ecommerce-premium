import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/**/*.{ts,tsx}',
    '../../packages/ui/src/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        gold: {
          DEFAULT: '#C9A84C',
          light: '#D4B96A',
          dark: '#A8892E',
          500: '#C9A84C',
        },
        surface: {
          DEFAULT: '#1E1E1E',
          dark: '#141414',
          elevated: '#252525',
          black: '#0A0A0A',
        },
        border: {
          DEFAULT: '#2E2E2E',
          light: '#3A3A3A',
        },
        premium: {
          text: '#F0F0F0',
          muted: '#888888',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};

export default config;
