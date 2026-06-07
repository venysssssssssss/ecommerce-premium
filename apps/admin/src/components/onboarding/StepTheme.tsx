'use client';

import { Sun, Moon } from 'lucide-react';
import { useOnboarding } from './useOnboarding';

const labelClass = 'label-field';
const inputClass = 'input-admin w-full';

const SUGGESTED_PALETTES = [
  { name: 'Signal Green', colors: ['#00E599', '#00B87C', '#00875C', '#06402C'] },
  { name: 'Azul Corporativo', colors: ['#3B82F6', '#2563EB', '#1D4ED8', '#1E3A5F'] },
  { name: 'Roxo Criativo', colors: ['#A855F7', '#9333EA', '#7E22CE', '#4C1D95'] },
  { name: 'Laranja Quente', colors: ['#F97316', '#EA580C', '#C2410C', '#7C2D12'] },
  { name: 'Rosa Chic', colors: ['#F472B6', '#EC4899', '#DB2777', '#831843'] },
  { name: 'Terracota', colors: ['#C56A3A', '#A0522D', '#8B4513', '#5C2E0A'] },
];

export function StepTheme() {
  const { data, patch } = useOnboarding();
  const accent = data.accentColor;
  const dark = data.storefrontMode === 'dark';

  // Preview surface colors flip with the storefront mode toggle.
  const paper = dark ? '#0F0F11' : '#FBF9F5';
  const ink = dark ? '#E8E5DE' : '#1B1916';

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-semibold">Configure o tema</h2>
        <p className="text-sm text-ink-500">Escolha a aparência da sua vitrine.</p>
      </div>

      {/* Wordmark */}
      <div>
        <label className={labelClass}>Nome da vitrine (wordmark)</label>
        <input
          className={inputClass}
          value={data.wordmark}
          onChange={(e) => patch({ wordmark: e.target.value })}
          placeholder="Nome exibido na vitrine"
        />
      </div>

      {/* Suggested palettes */}
      <div>
        <label className={labelClass}>Paletas sugeridas</label>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {SUGGESTED_PALETTES.map((p) => (
            <button
              key={p.name}
              onClick={() => patch({ accentColor: p.colors[0] })}
              className={`flex items-center gap-2 rounded-lg border border-ink-200 p-2 transition-all hover:border-accent/60 hover:shadow-sm ${
                accent === p.colors[0] ? 'border-accent bg-green-50 ring-1 ring-accent/20' : ''
              }`}
            >
              <div className="flex -space-x-1">
                {p.colors.slice(0, 4).map((c) => (
                  <span key={c} className="h-5 w-5 rounded-full border border-white shadow-sm" style={{ backgroundColor: c }} />
                ))}
              </div>
              <span className="text-xs font-medium">{p.name}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Custom color picker */}
      <div>
        <label className={labelClass}>Cor de destaque</label>
        <div className="flex gap-2">
          <input
            type="color"
            aria-label="Cor de destaque"
            className="h-10 w-12 cursor-pointer rounded border border-ink-200 bg-white"
            value={accent}
            onChange={(e) => patch({ accentColor: e.target.value })}
          />
          <input
            className={inputClass}
            value={accent}
            onChange={(e) => patch({ accentColor: e.target.value })}
            placeholder="#00E599"
          />
        </div>
      </div>

      {/* Dark / light toggle */}
      <div>
        <label className={labelClass}>Modo da vitrine</label>
        <div className="inline-flex rounded-lg border border-ink-200 p-1">
          <button
            onClick={() => patch({ storefrontMode: 'light' })}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-all ${
              !dark ? 'bg-accent text-ink-950' : 'text-ink-500 hover:text-ink-950'
            }`}
          >
            <Sun className="h-4 w-4" /> Claro
          </button>
          <button
            onClick={() => patch({ storefrontMode: 'dark' })}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-all ${
              dark ? 'bg-accent text-ink-950' : 'text-ink-500 hover:text-ink-950'
            }`}
          >
            <Moon className="h-4 w-4" /> Escuro
          </button>
        </div>
      </div>

      {/* Live preview (reflects accent + mode) */}
      <div className="rounded-xl border border-ink-200 p-4 transition-colors duration-300" style={{ backgroundColor: paper }}>
        <p className="mb-3 text-xs font-semibold" style={{ color: ink + '99' }}>
          Pré-visualização ao vivo
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <span
            className="rounded-full px-4 py-1.5 text-sm font-semibold transition-colors duration-300"
            style={{ backgroundColor: accent, color: '#0A0A0B' }}
          >
            {data.wordmark || 'Sua Loja'}
          </span>
          <span
            className="rounded-full border px-4 py-1.5 text-sm font-medium transition-colors duration-300"
            style={{ borderColor: accent, color: accent }}
          >
            Comprar agora
          </span>
          <span className="h-6 w-6 rounded-full transition-colors duration-300" style={{ backgroundColor: accent }} />
        </div>
        <p className="mt-3 text-xs" style={{ color: ink + '88' }}>
          Texto de exemplo na vitrine {dark ? 'no modo escuro' : 'no modo claro'}.
        </p>
      </div>

      <p className="text-xs text-ink-400">Ajuste fino completo em Configurações → Aparência.</p>
    </div>
  );
}
