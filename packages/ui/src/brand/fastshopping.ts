// FastShopping Brand — v1.0 (Brand Book)
// Light-mode, monochrome (white + Ink), Signal Green accent used sparingly.
// Typography: Bricolage Grotesque (display) + Hanken Grotesk (body) + JetBrains Mono.

const ink = {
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
} as const;

const green = {
  50: '#E4FBF1',
  100: '#C2F6DF',
  200: '#8DEEC2',
  300: '#4CE5A0',
  500: '#00E599',
  600: '#00B87C',
  700: '#00875C',
  900: '#06402C',
} as const;

export const FastShoppingBrand = {
  name: 'FastShopping',
  // Wordmark is rendered via <Logo/>; logoText kept for plain-text contexts.
  logoText: 'FastShopping',
  logoIcon: '', // legacy ⚡ removed — use <Logo/> component
  tagline: 'A plataforma de e-commerce que vende com você.',
  copyright: 'FastShopping © 2026',
  supportEmail: 'suporte@fastshopping.com.br',
  favicon: '/favicon.ico',
  ogImage: '/og-image.png',

  // Brand voice — used for tone audits and microcopy.
  voice: 'Direto ao ponto. Como quem respeita o tempo de quem vende.',

  colors: {
    // Semantic (brand book)
    primary: green[500], // Signal Green
    accent: green[500],
    accentPress: green[600],
    accentText: green[700], // AA-safe green for text on white
    ink: ink[950],
    inkSoft: ink[500],
    border: ink[200],
    surface: '#FFFFFF',
    bgTint: ink[50],
    danger: '#C0392B',
    dangerTint: '#FEE9E9',
    warning: '#E08A1E',
    warningTint: '#FFF4E5',
    // Platform brand colors (third-party surfaces)
    whatsapp: '#25D366',
    whatsappPress: '#1EA952',
    // Back-compat keys (legacy callers)
    secondary: green[500],
    surfaceBlack: '#FFFFFF',
    // Full scales
    inkScale: ink,
    greenScale: green,
  },

  typography: {
    fontFamily: "'Hanken Grotesk', system-ui, sans-serif",
    fontDisplay: "'Bricolage Grotesque', system-ui, sans-serif",
    fontMono: "'JetBrains Mono', ui-monospace, monospace",
    sizes: {
      xs: '0.75rem',
      sm: '0.875rem',
      base: '1rem',
      lg: '1.125rem',
      xl: '1.25rem',
      '2xl': '1.5rem',
      '3xl': '1.875rem',
      '4xl': '2.25rem',
    },
  },
} as const;
