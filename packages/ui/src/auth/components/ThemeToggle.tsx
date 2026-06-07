'use client';

import React from 'react';
import { useTheme } from '../useTheme';
import { AuthIcons } from '../icons';

interface ThemeToggleProps {
  style?: React.CSSProperties;
  className?: string;
}

/** Sun/moon theme toggle wired to useTheme(). Renders the icon of the
 *  theme you'd switch TO. SSR-safe: hidden until mounted to avoid mismatch. */
export function ThemeToggle({ style, className }: ThemeToggleProps) {
  const { theme, toggleTheme, mounted } = useTheme();
  return (
    <button
      type="button"
      className={`theme-toggle ${className ?? ''}`}
      style={style}
      onClick={toggleTheme}
      aria-label="Alternar tema"
      aria-pressed={mounted ? theme === 'dark' : undefined}
    >
      {theme === 'light' ? <AuthIcons.moon /> : <AuthIcons.sun />}
    </button>
  );
}
