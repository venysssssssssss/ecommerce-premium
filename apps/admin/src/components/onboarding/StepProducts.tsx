'use client';

import { useState } from 'react';
import { Loader2, Plus, CheckCircle, ImageIcon, Upload, ArrowRight } from 'lucide-react';
import { useOnboarding } from './useOnboarding';
import { quickProductSchema, collectErrors } from './validation';
import { Confetti } from './Confetti';

const inputClass = 'input-admin w-full';

export function StepProducts() {
  const { data, addProduct, addingProduct, productCount, skip } = useOnboarding();
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [image, setImage] = useState('');
  const [description, setDescription] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [celebrate, setCelebrate] = useState(false);

  const priceNumber = Number(price) || 0;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const errs = collectErrors(quickProductSchema, { name, price, image, description });
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;
    try {
      await addProduct({ name, price, image, description });
      setName('');
      setPrice('');
      setImage('');
      setDescription('');
      setCelebrate(true);
      setTimeout(() => setCelebrate(false), 2200);
    } catch {
      /* feedback surfaced by context */
    }
  }

  return (
    <div className="space-y-5">
      {celebrate && <Confetti count={24} />}

      <div>
        <h2 className="text-lg font-semibold">Adicione seu primeiro produto</h2>
        <p className="text-sm text-ink-500">Cadastro rápido — você refina os detalhes depois.</p>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {/* ── Form ── */}
        <form onSubmit={submit} className="space-y-3">
          <div>
            <input
              className={inputClass}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nome do produto"
            />
            {errors.name && <p className="mt-1 text-xs text-[var(--danger)]">{errors.name}</p>}
          </div>

          <div>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-ink-400">R$</span>
              <input
                className={`${inputClass} pl-8`}
                type="number"
                min="0"
                step="0.01"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="Preço"
              />
            </div>
            {errors.price && <p className="mt-1 text-xs text-[var(--danger)]">{errors.price}</p>}
          </div>

          <div className="relative">
            <ImageIcon className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" strokeWidth={1.6} />
            <input
              className={`${inputClass} pl-9`}
              value={image}
              onChange={(e) => setImage(e.target.value)}
              placeholder="URL da imagem (opcional)"
            />
          </div>

          <textarea
            className={`${inputClass} h-16 resize-none`}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Descrição curta (opcional)"
          />
          {errors.description && <p className="text-xs text-[var(--danger)]">{errors.description}</p>}

          <button
            type="submit"
            disabled={addingProduct}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-ink-950 transition-all hover:shadow-md disabled:opacity-50"
          >
            {addingProduct ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            {addingProduct ? 'Salvando...' : 'Adicionar produto'}
          </button>

          <a
            href="/produtos"
            className="inline-flex items-center gap-2 text-sm font-medium text-green-700 transition-colors hover:text-green-600"
          >
            <Upload className="h-4 w-4" strokeWidth={1.6} /> Importar via CSV
          </a>
        </form>

        {/* ── Live preview card (as it appears on the storefront) ── */}
        <div className="space-y-3">
          <p className="text-xs font-semibold text-ink-500">Pré-visualização na vitrine</p>
          <div className="overflow-hidden rounded-2xl border border-ink-200 bg-white shadow-sm">
            <div className="aspect-square w-full bg-ink-50">
              {image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={image} alt={name || 'Produto'} className="h-full w-full object-cover" />
              ) : (
                <div className="grid h-full w-full place-items-center text-ink-300">
                  <ImageIcon className="h-10 w-10" strokeWidth={1.2} />
                </div>
              )}
            </div>
            <div className="space-y-1 p-3">
              <p className="truncate text-sm font-semibold text-ink-900">{name || 'Nome do produto'}</p>
              <p className="text-base font-bold" style={{ color: data.accentColor }}>
                {priceNumber > 0
                  ? priceNumber.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
                  : 'R$ 0,00'}
              </p>
              <button
                className="mt-1 w-full rounded-full py-1.5 text-xs font-semibold text-ink-950"
                style={{ backgroundColor: data.accentColor }}
                type="button"
                disabled
              >
                Comprar
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Added products list */}
      {data.addedProducts.length > 0 && (
        <ul className="space-y-1.5 rounded-lg border border-ink-100 bg-ink-50 p-3">
          {data.addedProducts.map((n, i) => (
            <li key={i} className="flex items-center gap-2 text-sm font-medium text-ink-700">
              <CheckCircle className="h-4 w-4 text-green-600" strokeWidth={1.6} />
              {n}
            </li>
          ))}
        </ul>
      )}

      <div className="flex items-center justify-between">
        <p className="text-xs text-ink-400">{productCount} produto(s) na loja.</p>
        {/* 4.5.3 — encouraging skip */}
        <button
          onClick={skip}
          className="inline-flex items-center gap-1 text-sm font-medium text-ink-500 transition-colors hover:text-green-700"
        >
          Adicionar depois <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
