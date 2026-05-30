'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MapPin, Plus, Trash2, Pencil, Loader2, Star } from 'lucide-react';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/button';

interface Address {
  id: string;
  label: string;
  recipient_name: string;
  recipient_phone: string;
  zip_code: string;
  street: string;
  number: string;
  complement: string;
  neighborhood: string;
  city: string;
  state: string;
  is_default: boolean;
}

type AddressForm = Omit<Address, 'id'>;

const EMPTY: AddressForm = {
  label: '', recipient_name: '', recipient_phone: '', zip_code: '', street: '',
  number: '', complement: '', neighborhood: '', city: '', state: '', is_default: false,
};

/** Customer address book — list / add / edit / delete (S2.3.3a). */
export function AddressBook() {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<string | null>(null); // id | 'new' | null
  const [form, setForm] = useState<AddressForm>(EMPTY);

  const { data } = useQuery<{ data: Address[] }>({
    queryKey: ['customer-addresses'],
    queryFn: () => api.get('/customer/addresses'),
  });
  const addresses = data?.data || [];

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['customer-addresses'] });

  const save = useMutation({
    mutationFn: () =>
      editing === 'new'
        ? api.post('/customer/addresses', form)
        : api.patch(`/customer/addresses/${editing}`, form),
    onSuccess: () => { invalidate(); setEditing(null); setForm(EMPTY); },
  });

  const remove = useMutation({
    mutationFn: (id: string) => api.delete(`/customer/addresses/${id}`),
    onSuccess: invalidate,
  });

  function startNew() { setForm(EMPTY); setEditing('new'); }
  function startEdit(a: Address) {
    const { id: _id, ...rest } = a;
    setForm(rest);
    setEditing(a.id);
  }

  async function onCepBlur() {
    const clean = form.zip_code.replace(/\D/g, '');
    if (clean.length !== 8) return;
    try {
      const res = await fetch(`https://viacep.com.br/ws/${clean}/json/`);
      const d = await res.json();
      if (!d.erro) {
        setForm((f) => ({ ...f, street: d.logradouro || f.street, neighborhood: d.bairro || f.neighborhood, city: d.localidade || f.city, state: d.uf || f.state }));
      }
    } catch { /* ignore */ }
  }

  const set = (k: keyof AddressForm, v: string | boolean) => setForm((f) => ({ ...f, [k]: v }));

  return (
    <div className="card-editorial p-6">
      <div className="flex items-center justify-between mb-4">
        <h2 className="display text-lg text-ink flex items-center gap-2">
          <MapPin className="h-5 w-5 text-accent" /> Endereços
        </h2>
        {editing === null && (
          <Button size="sm" onClick={startNew}><Plus className="h-4 w-4" /> Novo endereço</Button>
        )}
      </div>

      {editing !== null ? (
        <form
          onSubmit={(e) => { e.preventDefault(); save.mutate(); }}
          className="grid grid-cols-2 gap-3"
        >
          <input className="input-editorial col-span-2" placeholder="Identificação (ex: Casa, Trabalho)" value={form.label} onChange={(e) => set('label', e.target.value)} />
          <input className="input-editorial" placeholder="Destinatário" value={form.recipient_name} onChange={(e) => set('recipient_name', e.target.value)} />
          <input className="input-editorial" placeholder="Telefone" value={form.recipient_phone} onChange={(e) => set('recipient_phone', e.target.value)} />
          <input className="input-editorial font-mono" placeholder="CEP" value={form.zip_code} onChange={(e) => set('zip_code', e.target.value)} onBlur={onCepBlur} />
          <input className="input-editorial" placeholder="Número" value={form.number} onChange={(e) => set('number', e.target.value)} />
          <input className="input-editorial col-span-2" placeholder="Rua" value={form.street} onChange={(e) => set('street', e.target.value)} />
          <input className="input-editorial" placeholder="Complemento" value={form.complement} onChange={(e) => set('complement', e.target.value)} />
          <input className="input-editorial" placeholder="Bairro" value={form.neighborhood} onChange={(e) => set('neighborhood', e.target.value)} />
          <input className="input-editorial" placeholder="Cidade" value={form.city} onChange={(e) => set('city', e.target.value)} />
          <input className="input-editorial uppercase" maxLength={2} placeholder="Estado (UF)" value={form.state} onChange={(e) => set('state', e.target.value)} />
          <label className="col-span-2 flex items-center gap-2 text-sm text-mute">
            <input type="checkbox" checked={form.is_default} onChange={(e) => set('is_default', e.target.checked)} />
            Definir como endereço padrão
          </label>
          <div className="col-span-2 flex gap-2">
            <Button type="submit" disabled={save.isPending}>
              {save.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Salvar endereço
            </Button>
            <Button type="button" variant="ghost" onClick={() => { setEditing(null); setForm(EMPTY); }}>Cancelar</Button>
          </div>
        </form>
      ) : addresses.length === 0 ? (
        <p className="text-sm text-mute">Nenhum endereço cadastrado.</p>
      ) : (
        <ul className="space-y-3">
          {addresses.map((a) => (
            <li key={a.id} className="flex items-start justify-between gap-4 border border-hair rounded-theme p-3">
              <div className="min-w-0">
                <p className="text-sm font-medium text-ink flex items-center gap-2">
                  {a.label || 'Endereço'}
                  {a.is_default && <span className="badge-accent inline-flex items-center gap-1"><Star className="h-3 w-3" /> Padrão</span>}
                </p>
                <p className="text-xs text-mute mt-0.5">
                  {a.street}, {a.number}{a.complement ? ` — ${a.complement}` : ''} · {a.neighborhood} · {a.city}/{a.state} · {a.zip_code}
                </p>
              </div>
              <div className="flex gap-1 shrink-0">
                <button onClick={() => startEdit(a)} className="p-2 text-mute hover:text-ink" aria-label="Editar endereço"><Pencil className="h-4 w-4" /></button>
                <button onClick={() => remove.mutate(a.id)} disabled={remove.isPending} className="p-2 text-mute hover:text-alert" aria-label="Remover endereço"><Trash2 className="h-4 w-4" /></button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
