'use client';

import { useState, useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { User, Lock, Loader2, MessageCircle } from 'lucide-react';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/button';

interface Profile {
  id: string;
  name: string;
  email: string;
  phone: string;
  whatsapp_opt_in: boolean;
}

/** Edit personal data + change password (S2.3.3a). */
export function ProfileSettings() {
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [profileMsg, setProfileMsg] = useState<string | null>(null);
  const [whatsappOptIn, setWhatsappOptIn] = useState(false);
  const [consentMsg, setConsentMsg] = useState<string | null>(null);

  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [pwMsg, setPwMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const { data } = useQuery<{ data: Profile }>({
    queryKey: ['customer-profile'],
    queryFn: () => api.get('/customer/profile'),
  });

  useEffect(() => {
    if (data?.data) {
      setName(data.data.name);
      setPhone(data.data.phone || '');
      setWhatsappOptIn(Boolean(data.data.whatsapp_opt_in));
    }
  }, [data]);

  const saveProfile = useMutation({
    mutationFn: () => api.patch('/customer/profile', { name, phone }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['customer-profile'] });
      setProfileMsg('Dados atualizados com sucesso.');
    },
    onError: (e: Error) => setProfileMsg(e.message),
  });

  const saveConsent = useMutation({
    mutationFn: () => api.patch('/customer/whatsapp-consent', { opted_in: whatsappOptIn }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['customer-profile'] });
      setConsentMsg(
        whatsappOptIn
          ? 'Você autorizou contatos pelo WhatsApp.'
          : 'Você saiu das mensagens de WhatsApp.'
      );
    },
    onError: (e: Error) => setConsentMsg(e.message || 'Erro ao atualizar consentimento.'),
  });

  const changePassword = useMutation({
    mutationFn: () =>
      api.post('/customer/change-password', { current_password: currentPw, new_password: newPw }),
    onSuccess: () => {
      setCurrentPw('');
      setNewPw('');
      setPwMsg({ ok: true, text: 'Senha alterada com sucesso.' });
    },
    onError: (e: Error) => setPwMsg({ ok: false, text: e.message || 'Erro ao alterar senha.' }),
  });

  return (
    <div className="grid md:grid-cols-2 gap-6">
      {/* Personal data */}
      <div className="card-editorial p-6">
        <h2 className="display text-lg text-ink mb-4 flex items-center gap-2">
          <User className="h-5 w-5 text-accent" /> Dados pessoais
        </h2>
        <form
          onSubmit={(e) => { e.preventDefault(); setProfileMsg(null); saveProfile.mutate(); }}
          className="space-y-3"
        >
          <div>
            <label htmlFor="acc-name" className="micro text-mute block mb-1">Nome</label>
            <input id="acc-name" className="input-editorial w-full" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} />
          </div>
          <div>
            <label htmlFor="acc-email" className="micro text-mute block mb-1">E-mail</label>
            <input id="acc-email" className="input-editorial w-full opacity-60" value={data?.data.email || ''} disabled />
          </div>
          <div>
            <label htmlFor="acc-phone" className="micro text-mute block mb-1">Telefone</label>
            <input id="acc-phone" className="input-editorial w-full" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="(11) 99999-9999" />
          </div>
          {profileMsg && <p className="text-xs text-mute">{profileMsg}</p>}
          {/* ponytail: disabilitado ate o perfil hidratar — submit antes disso tem name='' e a validacao nativa bloqueia silenciosamente */}
          <Button type="submit" disabled={!data?.data || saveProfile.isPending}>
            {saveProfile.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Salvar dados
          </Button>
        </form>
      </div>

      {/* WhatsApp consent */}
      <div className="card-editorial p-6">
        <h2 className="display text-lg text-ink mb-4 flex items-center gap-2">
          <MessageCircle className="h-5 w-5 text-accent" /> WhatsApp
        </h2>
        <form
          onSubmit={(e) => { e.preventDefault(); setConsentMsg(null); saveConsent.mutate(); }}
          className="space-y-3"
        >
          <label className="flex items-start gap-3 rounded-theme border border-hair bg-card/50 p-3 text-sm text-mute">
            <input
              type="checkbox"
              className="mt-1 accent-[var(--accent)]"
              checked={whatsappOptIn}
              onChange={(e) => setWhatsappOptIn(e.target.checked)}
            />
            <span>
              Aceito receber mensagens desta loja pelo WhatsApp sobre pedidos, ofertas e atendimento.
            </span>
          </label>
          <p className="text-xs text-mute">
            Você pode retirar o consentimento a qualquer momento. Automações de campanha só usam clientes com opt-in.
          </p>
          {consentMsg && <p className="text-xs text-mute">{consentMsg}</p>}
          <Button type="submit" disabled={saveConsent.isPending}>
            {saveConsent.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Salvar WhatsApp
          </Button>
        </form>
      </div>

      {/* Password */}
      <div className="card-editorial p-6">
        <h2 className="display text-lg text-ink mb-4 flex items-center gap-2">
          <Lock className="h-5 w-5 text-accent" /> Alterar senha
        </h2>
        <form
          onSubmit={(e) => { e.preventDefault(); setPwMsg(null); changePassword.mutate(); }}
          className="space-y-3"
        >
          <div>
            <label htmlFor="acc-cur-pw" className="micro text-mute block mb-1">Senha atual</label>
            <input id="acc-cur-pw" type="password" className="input-editorial w-full" value={currentPw} onChange={(e) => setCurrentPw(e.target.value)} required />
          </div>
          <div>
            <label htmlFor="acc-new-pw" className="micro text-mute block mb-1">Nova senha</label>
            <input id="acc-new-pw" type="password" className="input-editorial w-full" value={newPw} onChange={(e) => setNewPw(e.target.value)} required minLength={8} placeholder="Mínimo 8 caracteres" />
          </div>
          {pwMsg && <p className={`text-xs ${pwMsg.ok ? 'text-success' : 'text-alert'}`}>{pwMsg.text}</p>}
          <Button type="submit" disabled={changePassword.isPending}>
            {changePassword.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Alterar senha
          </Button>
        </form>
      </div>
    </div>
  );
}
