'use client';

import { useState, useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2, Send, Sparkles, ChevronRight, ChevronLeft, CheckCircle, Upload, X, FileImage } from 'lucide-react';
import {
  createCustomDesignRequest,
  listCustomDesignRequests,
  type CustomDesignRequest as CustomDesignRequestItem,
} from '@/lib/api';

const BUDGET_OPTIONS = [
  'Ate R$ 1.000',
  'R$ 1.000 -- R$ 3.000',
  'R$ 3.000 -- R$ 8.000',
  'Acima de R$ 8.000',
];

const STATUS_LABELS: Record<string, string> = {
  open: 'Aberto',
  in_review: 'Em analise',
  in_progress: 'Em producao',
  done: 'Concluido',
  rejected: 'Recusado',
};

const STEPS = [
  { key: 'description', label: 'Descricao', subtitle: 'Conte sua ideia' },
  { key: 'references', label: 'Referencias', subtitle: 'Imagens de inspiracao' },
  { key: 'details', label: 'Detalhes', subtitle: 'Orcamento e prazo' },
  { key: 'confirm', label: 'Confirmar', subtitle: 'Revise e envie' },
] as const;

type StepKey = (typeof STEPS)[number]['key'];

export function CustomDesignRequest() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<StepKey>('description');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [references, setReferences] = useState<string[]>([]);
  const [refUrl, setRefUrl] = useState('');
  const [budget, setBudget] = useState(BUDGET_OPTIONS[0]);
  const [deadline, setDeadline] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const requestsQuery = useQuery({
    queryKey: ['custom-design-requests'],
    queryFn: listCustomDesignRequests,
  });

  const mutation = useMutation({
    mutationFn: () =>
      createCustomDesignRequest({
        title,
        description,
        references,
        budget_range: budget,
        deadline,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['custom-design-requests'] });
      setTitle(''); setDescription(''); setReferences([]); setDeadline('');
      setBudget(BUDGET_OPTIONS[0]); setOpen(false); setStep('description');
      setFeedback('Solicitacao enviada! Nossa equipe entrara em contato.');
    },
    onError: (err: Error) => setFeedback(err.message || 'Erro ao enviar solicitacao.'),
  });

  function addReferenceUrl() {
    const url = refUrl.trim();
    if (url && !references.includes(url)) {
      setReferences([...references, url]);
      setRefUrl('');
    }
  }

  function removeReference(url: string) {
    setReferences(references.filter(r => r !== url));
  }

  function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files;
    if (!files) return;
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      const url = URL.createObjectURL(f);
      if (!references.includes(url)) setReferences(prev => [...prev, `${f.name} (upload)`]);
    }
  }

  function nextStep() {
    const currentIdx = STEPS.findIndex(s => s.key === step);
    if (currentIdx < STEPS.length - 1) setStep(STEPS[currentIdx + 1].key);
  }
  function prevStep() {
    const currentIdx = STEPS.findIndex(s => s.key === step);
    if (currentIdx > 0) setStep(STEPS[currentIdx - 1].key);
  }

  const canNext = () => {
    if (step === 'description') return title.length >= 3 && description.length > 0;
    if (step === 'references') return true;
    return true;
  };

  const requests: CustomDesignRequestItem[] = requestsQuery.data?.data ?? [];
  const inputClass = 'input-admin w-full';
  const labelClass = 'label-field';

  return (
    <section className="card-admin p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <Sparkles className="h-4 w-4 text-green-700" /> Design sob demanda
          </h2>
          <p className="mt-1 text-xs text-ink-500">
            Quer algo alem dos templates? Descreva sua ideia e nossa equipe cria um design exclusivo.
          </p>
        </div>
        {!open && (
          <button
            onClick={() => { setOpen(true); setStep('description'); setFeedback(null); }}
            className="shrink-0 rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-ink-950 transition-all hover:shadow-md"
          >
            Solicitar design custom
          </button>
        )}
      </div>

      {feedback && (
        <div className={`mt-4 rounded-md border p-3 text-sm ${feedback.includes('sucesso') || feedback.includes('enviada') ? 'border-green-300 bg-green-50' : 'border-red-200 bg-red-50 text-[var(--danger)]'}`}>
          {feedback}
        </div>
      )}

      {open && (
        <div className="mt-5">
          {/* Stepper header */}
          <div className="flex items-center gap-1 mb-6">
            {STEPS.map((s, idx) => {
              const currentIdx = STEPS.findIndex(st => st.key === step);
              const isCompleted = idx < currentIdx;
              const isCurrent = s.key === step;
              return (
                <div key={s.key} className="flex-1 flex items-center">
                  <div className={`flex flex-col items-center ${isCurrent || isCompleted ? 'text-green-700' : 'text-ink-400'}`}>
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold mb-1 transition-all ${
                      isCompleted ? 'bg-accent text-ink-950' :
                      isCurrent ? 'bg-green-50 border-2 border-accent text-green-700' :
                      'bg-ink-100 text-ink-500'
                    }`}>
                      {isCompleted ? <CheckCircle className="h-4 w-4" /> : idx + 1}
                    </div>
                    <span className="text-[10px] font-semibold text-center">{s.label}</span>
                    <span className="text-[9px] text-ink-400 text-center hidden sm:block">{s.subtitle}</span>
                  </div>
                  {idx < STEPS.length - 1 && (
                    <div className={`flex-1 h-0.5 mx-2 ${idx < currentIdx ? 'bg-accent' : 'bg-ink-200'}`} />
                  )}
                </div>
              );
            })}
          </div>

          {/* Step 1: Description */}
          {step === 'description' && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="md:col-span-2">
                <label className={labelClass}>Titulo *</label>
                <input
                  className={inputClass}
                  required minLength={3}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ex: Landing page de lancamento"
                  autoFocus
                />
              </div>
              <div className="md:col-span-2">
                <label className={labelClass}>Descricao *</label>
                <textarea
                  className={inputClass}
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="O que voce imagina? Estilo, referencias de marca, objetivos..."
                />
              </div>
            </div>
          )}

          {/* Step 2: References */}
          {step === 'references' && (
            <div className="space-y-4">
              <div>
                <label className={labelClass}>URLs de referencia</label>
                <div className="flex gap-2">
                  <input
                    className={inputClass}
                    value={refUrl}
                    onChange={(e) => setRefUrl(e.target.value)}
                    placeholder="https://exemplo.com/inspiracao"
                    onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addReferenceUrl())}
                  />
                  <button type="button" onClick={addReferenceUrl}
                    className="px-4 py-2 bg-white border border-ink-200 rounded-lg text-sm font-semibold hover:border-accent shrink-0">
                    + Adicionar
                  </button>
                </div>
              </div>
              <div>
                <label className={labelClass}>Upload de imagens</label>
                <label className="upload-zone cursor-pointer">
                  <Upload className="h-6 w-6 mx-auto mb-1 text-ink-400" />
                  <p className="text-xs text-ink-500">Clique para fazer upload de referencias visuais</p>
                  <input ref={fileInputRef} type="file" accept="image/*" multiple onChange={handleFileUpload} className="hidden" />
                </label>
              </div>
              {references.length > 0 && (
                <div>
                  <label className={labelClass}>Referencias ({references.length})</label>
                  <div className="flex flex-wrap gap-2">
                    {references.map((ref, i) => (
                      <div key={i} className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-ink-50 border border-ink-200 text-xs">
                        <FileImage className="h-3 w-3 text-ink-400" />
                        <span className="max-w-[150px] truncate">{ref}</span>
                        <button onClick={() => removeReference(ref)} className="text-ink-400 hover:text-[var(--danger)]">
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Step 3: Details */}
          {step === 'details' && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className={labelClass}>Orcamento</label>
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
            </div>
          )}

          {/* Step 4: Confirm */}
          {step === 'confirm' && (
            <div className="space-y-4">
              <div className="p-4 rounded-lg bg-ink-50 border border-ink-200 space-y-2 text-sm">
                <div><span className="text-ink-400">Titulo:</span> <strong>{title}</strong></div>
                <div><span className="text-ink-400">Descricao:</span> {description}</div>
                <div><span className="text-ink-400">Referencias:</span> {references.length || 'Nenhuma'}</div>
                <div><span className="text-ink-400">Orcamento:</span> {budget}</div>
                <div><span className="text-ink-400">Prazo:</span> {deadline || 'Nao informado'}</div>
              </div>
              <p className="text-xs text-ink-500">Nossa equipe analisara sua solicitacao e entrara em contato em ate 2 dias uteis.</p>
            </div>
          )}

          {/* Navigation buttons */}
          <div className="flex justify-between mt-6 pt-4 border-t border-ink-200">
            <div className="flex gap-2">
              {step !== 'description' && (
                <button type="button" onClick={prevStep}
                  className="inline-flex items-center gap-1 px-4 py-2 rounded-xl text-sm font-semibold border border-ink-200 hover:border-accent/60 transition-colors">
                  <ChevronLeft className="h-4 w-4" /> Voltar
                </button>
              )}
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => setOpen(false)}
                className="rounded-xl border border-ink-200 px-4 py-2 text-sm font-semibold">
                Cancelar
              </button>
              {step !== 'confirm' ? (
                <button type="button" onClick={nextStep} disabled={!canNext()}
                  className="inline-flex items-center gap-1 rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-ink-950 transition-all hover:shadow-md disabled:opacity-50">
                  Proximo <ChevronRight className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => mutation.mutate()}
                  disabled={mutation.isPending}
                  className="inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-ink-950 transition-all hover:shadow-md disabled:opacity-50"
                >
                  {mutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                  Enviar solicitacao
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Previous requests */}
      {requests.length > 0 && (
        <div className="mt-6">
          <p className="mb-2 text-xs uppercase tracking-[0.24em] text-ink-500 font-semibold">Solicitacoes anteriores</p>
          <ul className="divide-y divide-border rounded-xl border border-ink-200">
            {requests.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-4 p-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{r.title}</p>
                  <p className="text-xs text-ink-500">
                    {r.budget_range}{r.deadline ? ` · ${r.deadline}` : ''} ·{' '}
                    {new Date(r.created_at).toLocaleDateString('pt-BR')}
                  </p>
                </div>
                <span className="shrink-0 rounded-full border border-green-300 bg-green-50 px-3 py-1 text-xs text-green-700 font-medium">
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
