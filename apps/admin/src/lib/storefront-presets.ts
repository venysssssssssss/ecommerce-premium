import type { StorefrontTemplate, StoreSettingsPayload, ThemeConfigPayload } from './api';

export interface StorefrontPreset {
  template: StorefrontTemplate;
  label: string;
  vertical: string;
  description: string;
  theme: ThemeConfigPayload;
  merch: StoreSettingsPayload['merch'];
}

const baseMerch: StoreSettingsPayload['merch'] = {
  featured_categories: [],
  proof_module: 'battery',
  urgency_rule: 'stock',
  payment_priority: ['pix', 'card', 'boleto'],
  whatsapp: { enabled: false, number: '' },
};

const hangarTheme: ThemeConfigPayload = {
  template: 'hangar',
  tokens: {
    paper: '#0F0F11',
    paper_2: '#17171A',
    card: '#202024',
    ink: '#E8E5DE',
    ink_2: '#B8B2A8',
    mute: '#7C7468',
    accent: '#C56A3A',
    accent_soft: '#F2D7C7',
    accent_ink: '#0F0F11',
    alert: '#F59E0B',
    radius: 18,
    paper_chroma: 0.04,
  },
  fonts: {
    display: 'Space Grotesk',
    body: 'Space Grotesk',
    mono: 'IBM Plex Mono',
  },
  wordmark: 'FAST SHOPPING',
  voice: 'comercial',
};

const obraTheme: ThemeConfigPayload = {
  template: 'obra',
  tokens: {
    paper: '#F2EFE8',
    paper_2: '#E8E0D2',
    card: '#FFFFFF',
    ink: '#0B0B0B',
    ink_2: '#34302A',
    mute: '#777063',
    accent: '#F5C400',
    accent_soft: '#FFF3B0',
    accent_ink: '#0B0B0B',
    alert: '#DC2626',
    radius: 6,
    paper_chroma: 0.03,
  },
  fonts: {
    display: 'Anton',
    body: 'IBM Plex Sans',
    mono: 'IBM Plex Mono',
  },
  wordmark: 'Casa Quinta',
  voice: 'industrial',
};

const bossaTheme: ThemeConfigPayload = {
  template: 'bossa',
  tokens: {
    paper: '#FBF7F0',
    paper_2: '#F2E8DC',
    card: '#FFFFFF',
    ink: '#1B1916',
    ink_2: '#4A423A',
    mute: '#8B7D70',
    accent: '#E46D6A',
    accent_soft: '#FAD7D5',
    accent_ink: '#1B1916',
    alert: '#B45309',
    radius: 22,
    paper_chroma: 0.05,
  },
  fonts: {
    display: 'DM Serif Display',
    body: 'DM Sans',
    mono: 'DM Mono',
  },
  wordmark: 'Coletivo Lírio',
  voice: 'editorial',
};

export const STOREFRONT_PRESETS: StorefrontPreset[] = [
  {
    template: 'hangar',
    label: 'Hangar',
    vertical: 'Celulares',
    description: 'Dark técnico com acento terracota para eletrônicos premium.',
    theme: hangarTheme,
    merch: { ...baseMerch, proof_module: 'battery', urgency_rule: 'stock' },
  },
  {
    template: 'obra',
    label: 'Obra',
    vertical: 'Tintas & Construção',
    description: 'Paper mineral, preto denso e amarelo de obra para catálogo técnico.',
    theme: obraTheme,
    merch: { ...baseMerch, proof_module: 'material', urgency_rule: 'pickup' },
  },
  {
    template: 'bossa',
    label: 'Bossa',
    vertical: 'Beleza & Cabelo',
    description: 'Editorial quente com serif display e coral para beleza.',
    theme: bossaTheme,
    merch: { ...baseMerch, proof_module: 'ingredient', urgency_rule: 'edition' },
  },
  {
    template: 'custom',
    label: 'Custom',
    vertical: 'Personalizado',
    description: 'Começa em Hangar; edite tokens e fontes livremente.',
    theme: { ...hangarTheme, template: 'custom', wordmark: 'Minha Loja' },
    merch: baseMerch,
  },
];

export function createStoreSettingsFromPreset(template: StorefrontTemplate): StoreSettingsPayload {
  const preset = STOREFRONT_PRESETS.find((item) => item.template === template) ?? STOREFRONT_PRESETS[0];
  return {
    theme: {
      ...preset.theme,
      tokens: { ...preset.theme.tokens },
      fonts: { ...preset.theme.fonts },
    },
    merch: {
      ...preset.merch,
      featured_categories: [...preset.merch.featured_categories],
      payment_priority: [...preset.merch.payment_priority],
      whatsapp: { ...preset.merch.whatsapp },
    },
  };
}
