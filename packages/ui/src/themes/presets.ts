// ─── Theme presets for multi-tenant storefront ───
// Schema: §2.1 of docs/sprint/vitrine-editorial-multitenant.md
// Source: Hangar.html, Obra.html, Bossa.html, Vitrine Editorial.html

export interface ThemeTokens {
  paper: string;
  paper_2: string;
  card: string;
  ink: string;
  ink_2: string;
  mute: string;
  accent: string;
  accent_soft: string;
  accent_ink: string;
  alert: string;
  radius: number;
  paper_chroma: number;
}

export interface ThemeFonts {
  display: string;
  body: string;
  mono: string;
}

export type TemplateId = 'hangar' | 'obra' | 'bossa' | 'custom';
export type VoiceId = 'comercial' | 'industrial' | 'editorial';

export interface ThemePreset {
  template: TemplateId;
  tokens: ThemeTokens;
  fonts: ThemeFonts;
  wordmark: string;
  voice: VoiceId;
  logoUrl?: string;
  faviconUrl?: string;
}

export interface MerchConfig {
  featured_categories: string[];
  proof_module: 'battery' | 'material' | 'ingredient';
  urgency_rule: 'stock' | 'pickup' | 'edition';
  payment_priority: ('pix' | 'card' | 'boleto')[];
  whatsapp: { enabled: boolean; number: string };
  /** Configured free-shipping threshold (BRL). Absent/0 → no strip claim. */
  free_shipping_min_total?: number | null;
}

export interface StoreSettings {
  theme: ThemePreset;
  merch: MerchConfig;
}

export interface StoreConfig {
  theme: ThemePreset;
  merch: MerchConfig;
  store: {
    name: string;
    slug: string;
    currency: string;
    timezone: string;
    subscription_status?: string;
    subscription_ends_at?: string | null;
  };
}

// ─── HANGAR — celulares (FAST SHOPPING) ───
// Dark tech, graph-paper texture, mono-first typography
export const HANGAR: ThemePreset = {
  template: 'hangar',
  tokens: {
    paper:       '#0E1014',
    paper_2:     '#14171C',
    card:        '#1A1E25',
    ink:         '#E8E5DE',
    ink_2:       '#C0BCB2',
    mute:        '#6C6E74',
    accent:      '#F5C518',
    accent_soft: '#3D3520',
    accent_ink:  '#0E1014',
    alert:       '#FF453A',
    radius:      0,
    paper_chroma: 0.02,
  },
  fonts: {
    display: 'Space Grotesk',
    body:    'Space Grotesk',
    mono:    'IBM Plex Mono',
  },
  wordmark: 'FAST SHOPPING',
  voice: 'comercial',
};

// ─── OBRA — tintas/construção (Casa Quinta) ───
// Warm concrete, hazard tape accents, industrial bold
export const OBRA: ThemePreset = {
  template: 'obra',
  tokens: {
    paper:       '#E8E4DC',
    paper_2:     '#D8D2C5',
    card:        '#F2EFE8',
    ink:         '#0B0B0B',
    ink_2:       '#2A2725',
    mute:        '#5D5A55',
    accent:      '#FF5500',
    accent_soft: '#FFE0CC',
    accent_ink:  '#FFFFFF',
    alert:       '#C12E1F',
    radius:      0,
    paper_chroma: 0.06,
  },
  fonts: {
    display: 'Anton',
    body:    'IBM Plex Sans',
    mono:    'IBM Plex Mono',
  },
  wordmark: 'Casa Quinta',
  voice: 'industrial',
};

// ─── BOSSA — beleza/cabelo (Coletivo Lírio) ───
// Cream paper, serif editorial, coral-pink accents
export const BOSSA: ThemePreset = {
  template: 'bossa',
  tokens: {
    paper:       '#F4EFE8',
    paper_2:     '#ECE5D8',
    card:        '#FBF7F0',
    ink:         '#1B1916',
    ink_2:       '#3D3A33',
    mute:        '#6E6960',
    accent:      '#E85A8A',
    accent_soft: '#F8D5E0',
    accent_ink:  '#FFFFFF',
    alert:       '#C12E1F',
    radius:      8,
    paper_chroma: 0.03,
  },
  fonts: {
    display: 'DM Serif Display',
    body:    'DM Sans',
    mono:    'DM Mono',
  },
  wordmark: 'Coletivo Lírio',
  voice: 'editorial',
};

// ─── EDITORIAL — default/demo preset (Vitrine Editorial.html) ───
// Warm paper, serif display, terracotta accent
export const EDITORIAL: ThemePreset = {
  template: 'custom',
  tokens: {
    paper:       '#EFEBE2',
    paper_2:     '#E6E1D5',
    card:        '#F6F3EB',
    ink:         '#0D0C0A',
    ink_2:       '#2A2823',
    mute:        '#6E695B',
    accent:      '#B8472C',
    accent_soft: '#E9C9B7',
    accent_ink:  '#FFFFFF',
    alert:       '#C12E1F',
    radius:      4,
    paper_chroma: 0.04,
  },
  fonts: {
    display: 'Instrument Serif',
    body:    'Geist',
    mono:    'JetBrains Mono',
  },
  wordmark: 'FAST SHOPPING',
  voice: 'comercial',
};

// ─── Preset registry ───
export const PRESETS: Record<string, ThemePreset> = {
  hangar: HANGAR,
  obra: OBRA,
  bossa: BOSSA,
  editorial: EDITORIAL,
};

// ─── Helper: generate CSS custom properties from a preset ───
export function themeToCSS(theme: ThemePreset): Record<string, string> {
  const { tokens, fonts } = theme;
  return {
    '--paper':        tokens.paper,
    '--paper-2':      tokens.paper_2,
    '--card':         tokens.card,
    '--ink':          tokens.ink,
    '--ink-2':        tokens.ink_2,
    '--mute':         tokens.mute,
    '--accent':       tokens.accent,
    '--accent-soft':  tokens.accent_soft,
    '--accent-ink':   tokens.accent_ink,
    '--alert':        tokens.alert,
    '--radius':       `${tokens.radius}px`,
    '--paper-chroma': `${tokens.paper_chroma}`,
    '--font-display': `"${fonts.display}", system-ui, sans-serif`,
    '--font-body':    `"${fonts.body}", system-ui, sans-serif`,
    '--font-mono':    `"${fonts.mono}", ui-monospace, monospace`,
  };
}

// ─── Helper: detect if theme is dark (paper luminance < 0.5) ───
export function isDarkTheme(tokens: ThemeTokens): boolean {
  const hex = tokens.paper.replace('#', '');
  const r = parseInt(hex.slice(0, 2), 16) / 255;
  const g = parseInt(hex.slice(2, 4), 16) / 255;
  const b = parseInt(hex.slice(4, 6), 16) / 255;
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return lum < 0.5;
}
