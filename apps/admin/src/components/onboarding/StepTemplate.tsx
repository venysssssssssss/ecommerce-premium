'use client';

import { Check } from 'lucide-react';
import type { StorefrontTemplate } from '@/lib/api';
import { STOREFRONT_PRESETS } from '@/lib/storefront-presets';
import { useOnboarding } from './useOnboarding';

/** Mini browser mockup rendered from a preset's theme tokens. */
function TemplatePreview({ template, active }: { template: StorefrontTemplate; active: boolean }) {
  const preset = STOREFRONT_PRESETS.find((p) => p.template === template);
  if (!preset) return null;
  const t = preset.theme.tokens;

  return (
    <div
      className={`group relative overflow-hidden rounded-xl border-2 transition-all duration-300 ${
        active ? 'shadow-md ring-2 ring-accent/20 scale-[1.02]' : 'hover:scale-[1.03] hover:shadow-md'
      }`}
      style={{
        background: `linear-gradient(135deg, ${t.paper} 0%, ${t.accent_soft || t.accent + '33'} 100%)`,
        borderColor: active ? 'var(--accent)' : 'var(--ink-200)',
      }}
    >
      <div className="flex items-center gap-1.5 border-b border-white/20 px-3 py-2">
        <span className="h-2 w-2 rounded-full bg-red-400" />
        <span className="h-2 w-2 rounded-full bg-yellow-400" />
        <span className="h-2 w-2 rounded-full bg-green-400" />
      </div>
      <div className="space-y-2 p-3">
        <div className="flex items-center justify-between">
          <div className="h-2 w-16 rounded" style={{ backgroundColor: t.ink + '33' }} />
          <div className="flex gap-1">
            <div className="h-3 w-3 rounded-full" style={{ backgroundColor: t.accent }} />
            <div className="h-3 w-3 rounded-full" style={{ backgroundColor: t.ink + '22' }} />
          </div>
        </div>
        <div className="h-8 w-full rounded" style={{ backgroundColor: t.accent + '1A' }} />
        <div className="h-3 w-3/4 rounded" style={{ backgroundColor: t.ink + '22' }} />
        <div className="flex gap-2">
          <div className="h-10 w-10 flex-shrink-0 rounded" style={{ backgroundColor: t.accent + '2A' }} />
          <div className="flex-1 space-y-1">
            <div className="h-2 w-full rounded" style={{ backgroundColor: t.ink + '22' }} />
            <div className="h-2 w-2/3 rounded" style={{ backgroundColor: t.ink + '11' }} />
          </div>
        </div>
        <div className="mx-auto h-4 w-20 rounded-full" style={{ backgroundColor: t.accent }} />
      </div>
      {active && (
        <span className="absolute right-2 top-2 grid h-6 w-6 place-items-center rounded-full bg-accent text-ink-950 shadow">
          <Check className="h-4 w-4" />
        </span>
      )}
    </div>
  );
}

export function StepTemplate() {
  const { data, patch } = useOnboarding();
  const selected = STOREFRONT_PRESETS.find((p) => p.template === data.selectedTemplate);

  function select(template: StorefrontTemplate) {
    const preset = STOREFRONT_PRESETS.find((p) => p.template === template);
    patch({
      selectedTemplate: template,
      accentColor: preset?.theme.tokens.accent ?? data.accentColor,
      wordmark: data.wordmark || preset?.theme.wordmark || '',
    });
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-semibold">Escolha um template</h2>
        <p className="text-sm text-ink-500">Você pode personalizar tudo depois em Aparência.</p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {STOREFRONT_PRESETS.map((preset) => (
          <button
            key={preset.template}
            onClick={() => select(preset.template)}
            className="text-left"
            aria-pressed={data.selectedTemplate === preset.template}
          >
            <TemplatePreview template={preset.template} active={data.selectedTemplate === preset.template} />
            <p className="mt-2 text-sm font-semibold">{preset.label}</p>
            <p className="text-xs text-ink-500">{preset.vertical}</p>
          </button>
        ))}
      </div>

      {/* ── Expanded detail of the selected template ── */}
      {selected && (
        <div className="rounded-xl border border-ink-200 bg-ink-50 p-4 animate-slideUp">
          <div className="flex items-center gap-2">
            <span
              className="h-5 w-5 rounded-full border border-white shadow-sm"
              style={{ backgroundColor: selected.theme.tokens.accent }}
            />
            <h3 className="text-sm font-semibold">{selected.label}</h3>
            <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-700">
              {selected.vertical}
            </span>
          </div>
          <p className="mt-2 text-sm text-ink-600">{selected.description}</p>
          <ul className="mt-3 flex flex-wrap gap-2 text-xs text-ink-500">
            <li className="rounded-full border border-ink-200 px-2 py-1">
              Fonte: {selected.theme.fonts.display}
            </li>
            <li className="rounded-full border border-ink-200 px-2 py-1">
              Tom: {selected.theme.voice}
            </li>
            <li className="rounded-full border border-ink-200 px-2 py-1">
              Prova: {selected.merch.proof_module}
            </li>
            <li className="rounded-full border border-ink-200 px-2 py-1">
              Urgência: {selected.merch.urgency_rule}
            </li>
          </ul>
        </div>
      )}
    </div>
  );
}
