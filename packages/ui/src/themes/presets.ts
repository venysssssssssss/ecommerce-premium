/**
 * Theme presets for multi-tenant storefront.
 *
 * Each preset maps to a store template (§2.1 of the sprint contract).
 * Tokens are extracted from the reference HTML templates:
 *   - Hangar.html  (celulares / Thuram Cell)
 *   - Obra.html    (tintas/construção / Casa Quinta)
 *   - Bossa.html   (beleza/cabelo / Coletivo Lírio)
 *
 * Owner: Phase A (storefront design).
 * This file is a stub consumed read-only by Phase B (admin preview) and Phase C (seed).
 */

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

export interface ThemePreset {
  template: "hangar" | "obra" | "bossa" | "custom";
  tokens: ThemeTokens;
  fonts: ThemeFonts;
  wordmark: string;
  voice: "comercial" | "industrial" | "editorial";
}

// ---------------------------------------------------------------------------
// Hangar — celulares (dark, tech, Space Grotesk)
// ---------------------------------------------------------------------------
export const HANGAR: ThemePreset = {
  template: "hangar",
  tokens: {
    paper:        "#0E1014",
    paper_2:      "#14171C",
    card:         "#1A1E25",
    ink:          "#E8E5DE",
    ink_2:        "#C0BCB2",
    mute:         "#6C6E74",
    accent:       "#F5C518",
    accent_soft:  "#C49B0F",
    accent_ink:   "#E8E5DE",
    alert:        "#FF453A",
    radius:       2,
    paper_chroma: 0.02,
  },
  fonts: {
    display: "Space Grotesk",
    body:    "Space Grotesk",
    mono:    "IBM Plex Mono",
  },
  wordmark: "Thuram Cell",
  voice:    "comercial",
};

// ---------------------------------------------------------------------------
// Obra — tintas/construção (light, industrial, Anton)
// ---------------------------------------------------------------------------
export const OBRA: ThemePreset = {
  template: "obra",
  tokens: {
    paper:        "#F2EFE8",
    paper_2:      "#E8E4DC",
    card:         "#D8D2C5",
    ink:          "#0B0B0B",
    ink_2:        "#2A2725",
    mute:         "#5D5A55",
    accent:       "#FF5500",
    accent_soft:  "#C84200",
    accent_ink:   "#FFFFFF",
    alert:        "#FF453A",
    radius:       4,
    paper_chroma: 0.04,
  },
  fonts: {
    display: "Anton",
    body:    "IBM Plex Sans",
    mono:    "IBM Plex Mono",
  },
  wordmark: "Casa Quinta",
  voice:    "industrial",
};

// ---------------------------------------------------------------------------
// Bossa — beleza/cabelo (warm light, editorial, DM Serif Display)
// ---------------------------------------------------------------------------
export const BOSSA: ThemePreset = {
  template: "bossa",
  tokens: {
    paper:        "#FBF7F0",
    paper_2:      "#F4EFE8",
    card:         "#ECE5D8",
    ink:          "#1B1916",
    ink_2:        "#3D3A33",
    mute:         "#6E6960",
    accent:       "#E85A8A",
    accent_soft:  "#B83866",
    accent_ink:   "#FFFFFF",
    alert:        "#FF453A",
    radius:       12,
    paper_chroma: 0.06,
  },
  fonts: {
    display: "DM Serif Display",
    body:    "DM Sans",
    mono:    "DM Mono",
  },
  wordmark: "Coletivo Lírio",
  voice:    "editorial",
};

// ---------------------------------------------------------------------------
// Preset registry
// ---------------------------------------------------------------------------
export const PRESETS: Record<string, ThemePreset> = {
  hangar: HANGAR,
  obra:   OBRA,
  bossa:  BOSSA,
};

export type TemplateName = keyof typeof PRESETS;
