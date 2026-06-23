import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/**/*.{ts,tsx}',
    './src/vendor/fastshopping-ui/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        gold: {
          DEFAULT: '#C9A84C',
          light: '#D4B96A',
          dark: '#A8892E',
          50: '#FBF7EC',
          100: '#F5EBCA',
          200: '#EAD69A',
          300: '#DFC26A',
          400: '#D4AD3A',
          500: '#C9A84C',
          600: '#A8892E',
          700: '#7D6422',
          800: '#534017',
          900: '#2A200B',
        },
        surface: {
          DEFAULT: '#242424',
          dark: '#121212',
          elevated: '#1A1A1A',
          black: '#0A0A0A',
        },
        border: {
          DEFAULT: '#2E2E2E',
          light: '#3A3A3A',
        },
        premium: {
          text: '#F5F5F5',
          muted: '#A0A0A0',
        },
        success: '#22c55e',
        warning: '#f59e0b',
        danger: '#ef4444'
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['Inter', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        '2xl': '16px',
        '3xl': '24px',
      },
      boxShadow: {
        soft: '0 2px 8px rgba(0, 0, 0, 0.3)',
        premium: '0 4px 24px rgba(201, 168, 76, 0.1)',
        card: '0 2px 12px rgba(0, 0, 0, 0.4)',
        gold: '0 0 20px rgba(201, 168, 76, 0.15)',
      },
      backgroundImage: {
        'gradient-gold': 'linear-gradient(135deg, #C9A84C 0%, #A8892E 100%)',
        'gradient-dark': 'linear-gradient(180deg, #121212 0%, #0A0A0A 100%)',
        'gradient-hero': 'linear-gradient(135deg, #0A0A0A 0%, #121212 50%, #1A1A1A 100%)',
      },
    },
  },
  plugins: [],
};

export default config;
