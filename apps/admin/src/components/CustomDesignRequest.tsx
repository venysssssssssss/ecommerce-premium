'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2, Send, Sparkles } from 'lucide-react';
import {
  createCustomDesignRequest,
  listCustomDesignRequests,
  type CustomDesignRequest as CustomDesignRequestItem,
} from '@/lib/api';

const BUDGET_OPTIONS = [
  'Até R$ 1.000',
  'R$ 1.000 – R$ 3.000',
  'R$ 3.000 – R$ 8.000',
  'Acima de R$ 8.000',
];

const STATUS_LABELS: Record<string, string> = {
  open: 'Aberto',
  in_review: 'Em análise',
  in_progress: 'Em produção',
  done: 'Concluído',
  rejected: 'Recusado',
};

/**
 * "Solicitar Design Custom" — tenant submits a custom storefront design
 * request. Lists previous requests below the form.
 */
export function CustomDesignRequest() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [references, setReferences] = useState('');
  const [budget, setBudget] = useState(BUDGET_OPTIONS[0]);
  const [deadline, setDeadline] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const requestsQuery = useQuery({
    queryKey: ['custom-design-requests'],
    queryFn: listCustomDesignRequests,
  });

  const mutation = useMutation({
    mutationFn: () =>
      createCustomDesignRequest({
        title,
        description,
        references: references
          .split('\n')
          .map((r) => r.trim())
          .filter(Boolean),
        budget_range: budget,
        deadline,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['custom-design-requests'] });
      setTitle('');
      setDescription('');
      setReferences('');
      setDeadline('');
      setOpen(false);
      setFeedback('Solicitação enviada! Nossa equipe entrará em contato.');
    },
    onError: (err: Error) => setFeedback(err.message || 'Erro ao enviar solicitação.'),
  });

  const requests: CustomDesignRequestItem[] = requestsQuery.data?.data ?? [];
  const inputClass = 'input-admin w-full';
  const labelClass = 'block text-sm text-premium-muted mb-1';

  return (
    <section className="card-admin p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <Sparkles className="h-4 w-4 text-gold" /> Design sob demanda
          </h2>
          <p className="mt-1 text-xs text-premium-muted">
            Quer algo além dos templates? Descreva sua ideia e nossa equipe cria um design exclusivo.
          </p>
        </div>
        {!open && (
          <button
            onClick={() => { setOpen(true); setFeedback(null); }}
            className="shrink-0 rounded-xl bg-gold px-4 py-2 text-sm font-semibold text-surface-black transition-all hover:shadow-gold"
          >
            Solicitar design custom
          </button>
        )}
      </div>

      {feedback && (
        <div className="mt-4 rounded-md border border-gold/30 bg-gold/10 p-3 text-sm">{feedback}</div>
      )}

      {open && (
        <form
          onSubmit={(e) => { e.preventDefault(); mutation.mutate(); }}
          className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2"
        >
          <div className="md:col-span-2">
            <label className={labelClass}>Título *</label>
            <input
              className={inputClass}
              required
              minLength={3}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex: Landing page de lançamento"
            />
          </div>
          <div className="md:col-span-2">
            <label className={labelClass}>Descrição</label>
            <textarea
              className={inputClass}
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="O que você imagina? Estilo, referências de marca, objetivos…"
            />
          </div>
          <div className="md:col-span-2">
            <label className={labelClass}>Referências visuais (uma URL por linha)</label>
            <textarea
              className={inputClass}
              rows={2}
              value={references}
              onChange={(e) => setReferences(e.target.value)}
              placeholder={'https://exemplo.com/inspiracao-1\nhttps://exemplo.com/inspiracao-2'}
            />
          </div>
          <div>
            <label className={labelClass}>Orçamento</label>
            <select className={inputClass} value={budget} onChange={(e) => setBudget(e.target.value)}>
              {BUDGET_OPTIONS.map((b) => (
                <option key={b} value={b}>{b}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelClass}>Prazo desejado</label>
            <input
              className={inputClass}
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              placeholder="Ex: 3 semanas"
            />
          </div>
          <div className="md:col-span-2 flex gap-2">
            <button
              type="submit"
              disabled={mutation.isPending}
              className="inline-flex items-center gap-2 rounded-xl bg-gold px-4 py-2 text-sm font-semibold text-surface-black transition-all hover:shadow-gold disabled:opacity-50"
            >
              {mutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              Enviar solicitação
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-xl border border-border px-4 py-2 text-sm font-semibold"
            >
              Cancelar
            </button>
          </div>
        </form>
      )}

      {requests.length > 0 && (
        <div className="mt-6">
          <p className="mb-2 text-xs uppercase tracking-[0.24em] text-premium-muted">Solicitações</p>
          <ul className="divide-y divide-border rounded-xl border border-border">
            {requests.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-4 p-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{r.title}</p>
                  <p className="text-xs text-premium-muted">
                    {r.budget_range}{r.deadline ? ` · ${r.deadline}` : ''} ·{' '}
                    {new Date(r.created_at).toLocaleDateString('pt-BR')}
                  </p>
                </div>
                <span className="shrink-0 rounded-full border border-gold/30 bg-gold/10 px-3 py-1 text-xs text-gold">
                  {STATUS_LABELS[r.status] ?? r.status}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
