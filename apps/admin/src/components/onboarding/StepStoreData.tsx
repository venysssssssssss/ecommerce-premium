'use client';

import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useOnboarding } from './useOnboarding';
import { maskCpfCnpj, maskPhoneBR, maskCEP, fetchViaCep, formatViaCepAddress, digitsOnly } from './masks';
import { storeDataSchema, collectErrors } from './validation';
import { ImageUploader } from './ImageUploader';

const labelClass = 'label-field';
const inputClass = 'input-admin w-full';

export function StepStoreData() {
  const { data, patch, setStepValid, setFeedback } = useOnboarding();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [cepLoading, setCepLoading] = useState(false);

  // ── Realtime Zod validation → gate "Próximo" ──
  useEffect(() => {
    const errs = collectErrors(storeDataSchema, {
      storeName: data.storeName,
      document: data.document,
      phone: data.phone,
      cep: data.cep,
      address: data.address,
    });
    setErrors(errs);
    setStepValid(Object.keys(errs).length === 0);
  }, [data.storeName, data.document, data.phone, data.cep, data.address, setStepValid]);

  // ── CEP auto-fill via ViaCEP ──
  async function onCepBlur() {
    if (digitsOnly(data.cep).length !== 8) return;
    setCepLoading(true);
    const found = await fetchViaCep(data.cep);
    setCepLoading(false);
    if (found) {
      patch({ address: formatViaCepAddress(found) });
    } else {
      setFeedback('CEP não encontrado. Preencha o endereço manualmente.');
    }
  }

  const markTouched = (k: string) => setTouched((t) => ({ ...t, [k]: true }));
  const fieldError = (k: string) => (touched[k] ? errors[k] : undefined);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-semibold">Dados da loja</h2>
        <p className="text-sm text-ink-500">Conte um pouco sobre sua operação.</p>
      </div>

      {/* Logo */}
      <div>
        <label className={labelClass}>Logo da loja</label>
        <ImageUploader
          value={data.logoUrl}
          onChange={(url) => patch({ logoUrl: url })}
          onError={(m) => setFeedback(m)}
        />
      </div>

      {/* Store name */}
      <div>
        <label className={labelClass}>Nome da loja *</label>
        <input
          className={inputClass}
          value={data.storeName}
          onChange={(e) => patch({ storeName: e.target.value })}
          onBlur={() => markTouched('storeName')}
          placeholder="Minha Loja"
          autoFocus
          aria-invalid={Boolean(fieldError('storeName'))}
        />
        {fieldError('storeName') && <p className="mt-1 text-xs text-[var(--danger)]">{fieldError('storeName')}</p>}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {/* CPF / CNPJ */}
        <div>
          <label className={labelClass}>CPF / CNPJ</label>
          <input
            className={inputClass}
            value={data.document}
            onChange={(e) => patch({ document: maskCpfCnpj(e.target.value) })}
            onBlur={() => markTouched('document')}
            placeholder="000.000.000-00"
            inputMode="numeric"
            aria-invalid={Boolean(fieldError('document'))}
          />
          {fieldError('document') && <p className="mt-1 text-xs text-[var(--danger)]">{fieldError('document')}</p>}
        </div>

        {/* Phone */}
        <div>
          <label className={labelClass}>Telefone</label>
          <input
            className={inputClass}
            value={data.phone}
            onChange={(e) => patch({ phone: maskPhoneBR(e.target.value) })}
            onBlur={() => markTouched('phone')}
            placeholder="(11) 99999-0000"
            inputMode="numeric"
            aria-invalid={Boolean(fieldError('phone'))}
          />
          {fieldError('phone') && <p className="mt-1 text-xs text-[var(--danger)]">{fieldError('phone')}</p>}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-[160px_1fr]">
        {/* CEP */}
        <div>
          <label className={labelClass}>CEP</label>
          <div className="relative">
            <input
              className={inputClass}
              value={data.cep}
              onChange={(e) => patch({ cep: maskCEP(e.target.value) })}
              onBlur={() => { markTouched('cep'); onCepBlur(); }}
              placeholder="00000-000"
              inputMode="numeric"
              aria-invalid={Boolean(fieldError('cep'))}
            />
            {cepLoading && (
              <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-ink-400" />
            )}
          </div>
          {fieldError('cep') && <p className="mt-1 text-xs text-[var(--danger)]">{fieldError('cep')}</p>}
        </div>

        {/* Address */}
        <div>
          <label className={labelClass}>Endereço</label>
          <input
            className={inputClass}
            value={data.address}
            onChange={(e) => patch({ address: e.target.value })}
            placeholder="Preenchido automaticamente pelo CEP"
          />
        </div>
      </div>
    </div>
  );
}
