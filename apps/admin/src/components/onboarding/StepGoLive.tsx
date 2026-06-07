'use client';

import { CheckCircle, PartyPopper, Rocket, ExternalLink, LayoutDashboard } from 'lucide-react';
import { useOnboarding } from './useOnboarding';

export function StepGoLive() {
  const { data, productCount, paymentConfigured, emailVerified, goToStep, finish, published } =
    useOnboarding();

  const checklist = [
    { label: 'Loja configurada', done: Boolean(data.storeName), stepIdx: 0 },
    { label: 'Template escolhido', done: Boolean(data.selectedTemplate), stepIdx: 1 },
    { label: 'Produto cadastrado', done: productCount > 0, stepIdx: 3 },
    { label: 'Pagamento configurado', done: paymentConfigured, stepIdx: -1 },
    { label: 'Email verificado', done: emailVerified, stepIdx: -1 },
  ];

  const requiredDone = checklist.filter((c) => c.label !== 'Email verificado').every((c) => c.done);

  // ── Final celebration screen ──
  if (published) {
    return (
      <div className="space-y-5 py-6 text-center animate-slideUp">
        <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-green-100 text-green-700 animate-checkPop">
          <PartyPopper className="h-8 w-8" />
        </div>
        <div>
          <h2 className="text-2xl font-bold">Sua loja está no ar! 🎉</h2>
          <p className="mt-1 text-sm text-ink-500">
            Parabéns! {data.storeName || 'Sua loja'} está pronta para receber pedidos.
          </p>
        </div>
        <div className="flex flex-wrap justify-center gap-3">
          <a
            href="/"
            className="inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-ink-950 transition-all hover:shadow-md"
          >
            <LayoutDashboard className="h-4 w-4" /> Começar a usar o painel
          </a>
          <a
            href={typeof window !== 'undefined' ? `${window.location.origin}` : '#'}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 rounded-xl border border-ink-200 px-5 py-2.5 text-sm font-semibold transition-all hover:border-ink-950"
          >
            <ExternalLink className="h-4 w-4" /> Visitar vitrine
          </a>
        </div>
        <p className="text-xs text-ink-400">Redirecionando para o painel…</p>
      </div>
    );
  }

  // ── Pre-publish checklist ──
  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-semibold">Pronto para publicar?</h2>
        <p className="text-sm text-ink-500">Verifique os itens antes de ativar sua loja.</p>
      </div>

      <ul className="space-y-3">
        {checklist.map((c) => (
          <li
            key={c.label}
            className={`flex items-center gap-3 rounded-xl border p-3 transition-all ${
              c.done ? 'border-green-200 bg-green-50/50' : 'border-ink-200'
            }`}
          >
            <span
              className={`grid h-7 w-7 shrink-0 place-items-center rounded-full transition-all ${
                c.done ? 'bg-green-100 text-green-700 animate-checkPop' : 'bg-ink-100 text-ink-400'
              }`}
            >
              {c.done ? <CheckCircle className="h-5 w-5" strokeWidth={1.6} /> : <span className="text-xs font-bold">!</span>}
            </span>
            <span className={`text-sm font-medium ${c.done ? 'text-ink-700' : 'text-ink-500'}`}>{c.label}</span>
            {c.done ? (
              <span className="ml-auto text-xs text-green-600">Concluído</span>
            ) : c.label.includes('Pagamento') ? (
              <a href="/configuracoes?tab=payment" className="ml-auto text-xs font-medium text-green-700 hover:underline">
                Configurar
              </a>
            ) : c.label.includes('Email') ? (
              <span className="ml-auto text-xs text-ink-400">Opcional</span>
            ) : (
              <button
                onClick={() => goToStep(c.stepIdx)}
                className="ml-auto text-xs font-medium text-green-700 hover:underline"
              >
                Resolver
              </button>
            )}
          </li>
        ))}
      </ul>

      {requiredDone ? (
        <button
          onClick={finish}
          className="inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-ink-950 transition-all hover:shadow-md animate-progressPulse"
        >
          <Rocket className="h-4 w-4" /> Publicar loja
        </button>
      ) : (
        <p className="text-sm italic text-ink-400">
          Complete os itens obrigatórios acima para publicar sua loja.
        </p>
      )}
    </div>
  );
}
