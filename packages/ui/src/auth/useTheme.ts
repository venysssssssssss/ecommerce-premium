'use client';

import { useCallback, useEffect, useState } from 'react';

export const AUTH_THEME_KEY = 'fs_auth_theme';
export type AuthTheme = 'light' | 'dark';

function readInitial(): AuthTheme {
  if (typeof window === 'undefined') return 'light';
  try {
    const stored = window.localStorage.getItem(AUTH_THEME_KEY);
    if (stored === 'light' || stored === 'dark') return stored;
  } catch {
    /* localStorage unavailable */
  }
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function apply(theme: AuthTheme) {
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-theme', theme);
  }
}

/**
 * Theme hook for the auth experience.
 * - Reads/writes `localStorage` (`fs_auth_theme`).
 * - Respects `prefers-color-scheme` on first visit.
 * - Applies `data-theme` to <html>.
 * SSR-safe: pair with `themeInitScript` injected in <head> to avoid FOUC.
 */
export function useTheme() {
  const [theme, setThemeState] = useState<AuthTheme>('light');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const initial = readInitial();
    setThemeState(initial);
    apply(initial);
    setMounted(true);
  }, []);

  const setTheme = useCallback((next: AuthTheme) => {
    setThemeState(next);
    apply(next);
    try {
      window.localStorage.setItem(AUTH_THEME_KEY, next);
    } catch {
      /* localStorage unavailable */
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme(theme === 'light' ? 'dark' : 'light');
  }, [theme, setTheme]);

  return { theme, setTheme, toggleTheme, mounted };
}

/**
 * Inline script string to run in <head> BEFORE paint so `data-theme`
 * is set synchronously — prevents flash of wrong theme (FOUC).
 * Usage (Next App Router layout):
 *   <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
 */
export const themeInitScript = `(function(){try{var k='${AUTH_THEME_KEY}';var t=localStorage.getItem(k);if(t!=='light'&&t!=='dark'){t=window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';}document.documentElement.setAttribute('data-theme',t);}catch(e){}})();`;
