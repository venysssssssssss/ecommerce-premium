import { FastShoppingBrand } from './brand/fastshopping';

// Single source of truth for brand hex values is FastShoppingBrand.
// This module only re-exposes them under the legacy flat token shape.
const { colors } = FastShoppingBrand;

export const tokens = {
  color: {
    white: colors.surface,
    ink50: colors.inkScale[50],
    ink100: colors.inkScale[100],
    ink200: colors.inkScale[200],
    ink300: colors.inkScale[300],
    ink400: colors.inkScale[400],
    ink500: colors.inkScale[500],
    ink700: colors.inkScale[700],
    ink950: colors.inkScale[950],
    green50: colors.greenScale[50],
    green500: colors.greenScale[500],
    green700: colors.greenScale[700],
    danger: colors.danger,
    dangerTint: colors.dangerTint,
    warning: colors.warning,
    warningTint: colors.warningTint,
    surface: colors.bgTint,
    border: colors.border,
    text: colors.ink,
    muted: colors.inkSoft,
    success: colors.accentText,
    whatsapp: colors.whatsapp,
  },
  radius: {
    sm: '8px',
    md: '12px',
    lg: '18px',
    xl: '28px',
    '2xl': '28px',
  },
} as const;
