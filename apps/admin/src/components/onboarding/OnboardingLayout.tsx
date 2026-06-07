'use client';

import { Check, ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';
import { STEPS } from './types';
import { useOnboarding } from './useOnboarding';

/** Premium step progress bar + navigation footer wrapping the active step. */
export function OnboardingLayout({ children }: { children: React.ReactNode }) {
  const { stepIdx, step, slideDir, goToStep, prev, next, skip, busy, feedback, stepValid } =
    useOnboarding();

  const slideOut = slideDir === 'left' ? 'animate-slideLeft' : slideDir === 'right' ? 'animate-slideRight' : '';

  return (
    <div className="mx-auto max-w-3xl space-y-8 py-6">
      <div>
        <p className="eyebrow">Bem-vindo</p>
        <h1 className="text-2xl font-bold">Vamos configurar sua loja</h1>
      </div>

      {/* ── Progress stepper ── */}
      <ol className="flex items-center gap-2" aria-label="Progresso da configuração">
        {STEPS.map((s, i) => {
          const done = i < stepIdx;
          const current = i === stepIdx;
          const Icon = s.icon;
          return (
            <li key={s.key} className="flex flex-1 items-center gap-2 last:flex-none">
              <button
                onClick={() => { if (done) goToStep(i); }}
                disabled={!done}
                aria-current={current ? 'step' : undefined}
                aria-label={`${s.label}${done ? ' (concluído)' : current ? ' (atual)' : ''}`}
                className={`grid h-9 w-9 shrink-0 place-items-center rounded-full border text-sm font-bold transition-all ${
                  current
                    ? 'border-accent bg-accent text-ink-950 ring-2 ring-accent/30 animate-progressPulse'
                    : done
                      ? 'border-accent/40 bg-green-50 text-green-700 hover:bg-green-100 hover:border-accent cursor-pointer'
                      : 'border-ink-200 text-ink-400 opacity-60 cursor-default'
                }`}
              >
                {done ? <Check className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
              </button>
              <span
                className={`text-xs font-medium transition-colors ${
                  current ? 'text-green-700 font-semibold' : done ? 'text-ink-500' : 'text-ink-400 opacity-70'
                }`}
              >
                {s.label}
              </span>
              {i < STEPS.length - 1 && (
                <span className={`h-px flex-1 min-w-[12px] ${done ? 'bg-accent/40' : 'bg-border'}`} />
              )}
            </li>
          );
        })}
      </ol>

      {feedback && (
        <div
          role="alert"
          className="rounded-md border border-[var(--danger)]/20 bg-[var(--danger-tint)] p-3 text-sm text-[var(--danger)] animate-slideUp"
        >
          {feedback}
        </div>
      )}

      <div className="card-admin overflow-hidden p-6">
        <div className={`transition-opacity duration-200 ${slideDir ? 'opacity-0' : ''}`} key={step}>
          <div className={slideDir ? slideOut : 'animate-slideUp'}>{children}</div>
        </div>
      </div>

      {/* ── Nav footer (hidden on go-live, which owns its own CTA) ── */}
      {step !== 'golive' && (
        <div className="flex items-center justify-between">
          <button
            onClick={prev}
            disabled={stepIdx === 0}
            className="inline-flex items-center gap-2 rounded-xl border border-ink-200 px-4 py-2.5 text-sm font-semibold transition-all hover:border-ink-950 disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" strokeWidth={1.6} /> Voltar
          </button>
          <div className="flex items-center gap-3">
            <button onClick={skip} className="px-4 py-2 text-sm text-ink-500 transition-colors hover:text-green-700">
              Pular
            </button>
            <button
              onClick={next}
              disabled={busy || !stepValid}
              className="inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-ink-950 transition-all hover:shadow-md disabled:opacity-50"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ChevronRight className="h-4 w-4" strokeWidth={1.6} />}
              Continuar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
