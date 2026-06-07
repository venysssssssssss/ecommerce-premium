'use client';

import { useSearchParams, useRouter } from 'next/navigation';
import { notFound } from 'next/navigation';
import { PRESETS, themeToCSS, type ThemePreset } from '@fastshopping/ui';
import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { Chip } from '@/components/ui/Chip';
import { Frame } from '@/components/ui/Frame';

// Block on production
if (process.env.NODE_ENV === 'production') {
  notFound();
}

export default function DevTokensPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  
  const currentThemeKey = searchParams.get('theme') || 'editorial';
  const activePreset: ThemePreset = PRESETS[currentThemeKey] || PRESETS.editorial;

  const cssVars = themeToCSS(activePreset);

  const changeTheme = (key: string) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set('theme', key);
    router.push(`?${params.toString()}`);
  };

  // Contrast checker (simple relative luminance formula)
  const getLuminance = (hexColor: string) => {
    const hex = hexColor.replace('#', '');
    const r = parseInt(hex.slice(0, 2), 16) / 255;
    const g = parseInt(hex.slice(2, 4), 16) / 255;
    const b = parseInt(hex.slice(4, 6), 16) / 255;
    
    const a = [r, g, b].map((v) => {
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return a[0] * 0.2126 + a[1] * 0.7152 + a[2] * 0.0722;
  };

  const getContrastRatio = (color1: string, color2: string) => {
    const l1 = getLuminance(color1);
    const l2 = getLuminance(color2);
    const brightest = Math.max(l1, l2);
    const darkest = Math.min(l1, l2);
    return (brightest + 0.05) / (darkest + 0.05);
  };

  const checkWCAG = (ratio: number) => {
    if (ratio >= 7) return { text: 'AAA Pass', class: 'bg-success/10 text-success border-success/20' };
    if (ratio >= 4.5) return { text: 'AA Pass', class: 'bg-success/10 text-success border-success/20' };
    if (ratio >= 3) return { text: 'Large Text Pass', class: 'bg-warning/10 text-warning border-warning/20' };
    return { text: 'Fail', class: 'bg-danger/10 text-danger border-danger/20' };
  };

  return (
    <div 
      style={cssVars as React.CSSProperties}
      className="bg-paper text-ink min-h-screen py-12 transition-all duration-300"
    >
      <div className="wrap space-y-12">
        {/* Header */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 border-b border-hair pb-6">
          <div>
            <span className="eyebrow block">Ambiente de Desenvolvimento</span>
            <h1 className="display text-4xl mt-1">Design System Spec</h1>
            <p className="text-mute text-sm mt-1 font-mono">
              Active Template: <strong className="text-accent uppercase">{activePreset.template}</strong> · Voice: <strong className="text-ink uppercase">{activePreset.voice}</strong>
            </p>
          </div>
          
          <div className="flex flex-wrap gap-2">
            {Object.keys(PRESETS).map((key) => (
              <button
                key={key}
                onClick={() => changeTheme(key)}
                className={`px-4 py-2 font-mono text-xs uppercase tracking-wider border rounded-theme transition-all ${
                  currentThemeKey === key
                    ? 'border-accent bg-accent/10 text-accent font-semibold'
                    : 'border-hair-strong text-mute hover:border-accent hover:text-ink'
                }`}
              >
                {key}
              </button>
            ))}
          </div>
        </div>

        {/* Colors Palette Grid */}
        <div className="space-y-4">
          <SectionHeader eyebrow="01 / Color Palette" title="Tokens Cromáticos" />
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4">
            {Object.entries(activePreset.tokens).map(([name, val]) => {
              if (name === 'radius' || name === 'paper_chroma') return null;
              return (
                <div key={name} className="card-editorial p-4 flex flex-col justify-between h-36">
                  <div 
                    className="h-12 w-full rounded-theme border border-hair shadow-soft" 
                    style={{ backgroundColor: String(val) }}
                  />
                  <div className="mt-4">
                    <span className="eyebrow text-[9px] block leading-none">{name}</span>
                    <span className="font-mono text-xs font-semibold text-ink leading-tight block mt-1">
                      {String(val)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Typography Specimens */}
        <div className="space-y-4">
          <SectionHeader eyebrow="02 / Typography" title="Escalas e Fontes" />
          <div className="card-editorial p-6 space-y-6">
            <div className="border-b border-hair pb-4">
              <span className="eyebrow block mb-2">Display Font Face (Display / Headings)</span>
              <p className="display text-4xl">{activePreset.fonts.display}</p>
            </div>
            
            <div className="border-b border-hair pb-4">
              <span className="eyebrow block mb-2">Body Font Face (Body / Copy)</span>
              <p className="font-body text-base">{activePreset.fonts.body} — The quick brown fox jumps over the lazy dog.</p>
            </div>

            <div className="pb-2">
              <span className="eyebrow block mb-2">Mono Font Face (SKUs, labels, currency)</span>
              <p className="font-mono text-sm">{activePreset.fonts.mono} — SKU #2901-B · R$ 1.250,00</p>
            </div>

            <hr className="rule-strong" />

            <div className="space-y-6 pt-2">
              <div>
                <span className="eyebrow block text-[10px]">display text-5xl</span>
                <h1 className="display text-5xl">O design que define e molda a vitrine</h1>
              </div>

              <div>
                <span className="eyebrow block text-[10px]">display text-3xl</span>
                <h2 className="display text-3xl">Coleção de Outono/Inverno com materiais premium</h2>
              </div>

              <div>
                <span className="eyebrow block text-[10px]">eyebrow</span>
                <p className="eyebrow">Edição Limitada de Lançamento</p>
              </div>

              <div>
                <span className="eyebrow block text-[10px]">micro</span>
                <p className="micro">Frete grátis para todo o Brasil</p>
              </div>

              <div>
                <span className="eyebrow block text-[10px]">font-body text-base</span>
                <p className="font-body text-base">
                  Construído para suportar as necessidades do comércio moderno multitenant. Cada tenant define sua voz, tipografia e cores através de um único painel, injetando instantaneamente os tokens em tempo de renderização.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Interactive UI Specimens */}
        <div className="space-y-4">
          <SectionHeader eyebrow="03 / Interactive Elements" title="Componentes Primitivos" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Buttons */}
            <div className="card-editorial p-6 space-y-4">
              <h3 className="font-semibold text-lg border-b border-hair pb-2 text-ink">Buttons</h3>
              <div className="flex flex-wrap gap-3">
                <Button variant="solid">Primary Solid</Button>
                <Button variant="ghost">Secondary Ghost</Button>
                <Button variant="link">Link Button</Button>
                <Button variant="whatsapp">WhatsApp Direct</Button>
              </div>
            </div>

            {/* Chips & Containers */}
            <div className="card-editorial p-6 space-y-4">
              <h3 className="font-semibold text-lg border-b border-hair pb-2 text-ink">Chips & Cards</h3>
              <div className="flex flex-wrap gap-2">
                <Chip variant="default">Default</Chip>
                <Chip variant="accent">Accent Label</Chip>
                <Chip variant="alert">Alert Tag</Chip>
              </div>

              <div className="grid grid-cols-2 gap-3 mt-4">
                <Frame variant="flat" padding className="h-20 flex items-center justify-center">
                  <span className="text-xs text-mute">Frame Flat</span>
                </Frame>
                <Frame variant="raised" padding className="h-20 flex items-center justify-center">
                  <span className="text-xs text-ink font-medium">Frame Raised</span>
                </Frame>
              </div>
            </div>
          </div>
        </div>

        {/* Color Contrast Checking Grid */}
        <div className="space-y-4">
          <SectionHeader eyebrow="04 / Accessibility" title="WCAG 2.1 Contrast Check" />
          <div className="card-editorial overflow-hidden">
            <table className="w-full text-left border-collapse font-mono text-xs">
              <thead>
                <tr className="bg-paper-2 border-b border-hair text-ink font-semibold">
                  <th className="p-4">Text Color</th>
                  <th className="p-4">Bg Color</th>
                  <th className="p-4">Contrast Ratio</th>
                  <th className="p-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hair">
                {[
                  { text: 'ink', bg: 'paper' },
                  { text: 'ink_2', bg: 'paper' },
                  { text: 'mute', bg: 'paper' },
                  { text: 'accent', bg: 'paper' },
                  { text: 'accent_ink', bg: 'accent' },
                  { text: 'alert', bg: 'paper' },
                  { text: 'ink', bg: 'card' },
                ].map(({ text, bg }) => {
                  const tColor = activePreset.tokens[text as keyof typeof activePreset.tokens] as string;
                  const bgColor = activePreset.tokens[bg as keyof typeof activePreset.tokens] as string;
                  const ratio = getContrastRatio(tColor, bgColor);
                  const result = checkWCAG(ratio);

                  return (
                    <tr key={`${text}-${bg}`} className="hover:bg-paper-2/40">
                      <td className="p-4">
                        <div className="flex items-center gap-2">
                          <div className="w-3 h-3 rounded-full border border-hair" style={{ backgroundColor: tColor }} />
                          <span>{text} ({tColor})</span>
                        </div>
                      </td>
                      <td className="p-4">
                        <div className="flex items-center gap-2">
                          <div className="w-3 h-3 rounded-full border border-hair" style={{ backgroundColor: bgColor }} />
                          <span>{bg} ({bgColor})</span>
                        </div>
                      </td>
                      <td className="p-4 font-semibold">{ratio.toFixed(2)}:1</td>
                      <td className="p-4">
                        <span className={`px-2 py-1 rounded-theme border text-[10px] font-semibold uppercase tracking-wider ${result.class}`}>
                          {result.text}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
