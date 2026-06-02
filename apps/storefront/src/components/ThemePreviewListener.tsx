'use client';
import { useEffect } from 'react';
import { themeToCSS } from '@fastshopping/ui';

export function ThemePreviewListener() {
  useEffect(() => {
    function handler(e: MessageEvent) {
      if (e.data?.type !== 'theme-preview') return;
      const { tokens, fonts } = e.data;
      if (!tokens) return;
      // We pass template, wordmark, and voice as placeholders since they are required for ThemePreset
      const css = themeToCSS({
        template: 'custom',
        tokens,
        fonts: fonts || { display: 'Space Grotesk', body: 'Space Grotesk', mono: 'IBM Plex Mono' },
        wordmark: '',
        voice: 'comercial',
      });
      const root = document.documentElement;
      Object.entries(css).forEach(([k, v]) => {
        root.style.setProperty(k, v);
      });
    }
    window.addEventListener('message', handler);
    return () => window.removeEventListener('message', handler);
  }, []);
  return null;
}
