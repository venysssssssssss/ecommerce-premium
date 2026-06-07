'use client';

import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Search, UserPlus, Trash2, Shield, Mail, Calendar, Loader2, Circle } from 'lucide-react';
import { useDebounce, Skeleton, EmptyState, ErrorState } from '@fastshopping/ui';
import { api } from '@/lib/api';
import { Badge } from '@/components/ui/Badge';
import { Tooltip } from '@/components/ui/Tooltip';

interface TenantMember {
  id: string;
  user_id: string;
  name: string;
  email: string;
  role: string;
  is_active: boolean;
  joined_at: string;
  last_login_at?: string;
  is_online?: boolean;
  store_ids?: string[];
}

const ROLE_CONFIG: Record<string, { label: string; variant: 'accent' | 'neutral' | 'info' | 'warning' | 'danger' | undefined; description: string; color: string }> = {
  owner: { label: 'Owner', variant: 'accent', description: 'Acesso total a plataforma, incluindo billing e exclusao de loja', color: 'var(--accent)' },
  admin: { label: 'Admin', variant: 'danger', description: 'Gerencia tudo exceto billing. Pode convidar e remover usuarios', color: 'var(--danger)' },
  manager: { label: 'Manager', variant: 'info', description: 'Gerencia produtos, pedidos, estoque, promocoes e clientes', color: '#3B82F6' },
  editor: { label: 'Editor', variant: 'accent', description: 'Cria e edita produtos, categorias e conteudo. Nao acessa pedidos', color: 'var(--green-700)' },
  support: { label: 'Suporte', variant: 'warning', description: 'Visualiza pedidos e clientes. Pode responder reviews', color: 'var(--warning)' },
  viewer: { label: 'Viewer', variant: 'neutral', description: 'Acesso somente leitura ao painel', color: 'var(--ink-500)' },
  customer: { label: 'Cliente', variant: 'neutral', description: 'Acesso a area do cliente. Sem acesso ao admin', color: 'var(--ink-400)' },
};

/** Deterministic avatar background from email hash */
function avatarBg(email: string): string {
  let hash = 0;
  for (let i = 0; i < email.length; i++) {
    hash = email.charCodeAt(i) + ((hash << 5) - hash);
  }
  const hue = Math.abs(hash % 360);
  return `hsl(${hue}, 55%, 92%)`;
}
function avatarFg(email: string): string {
  let hash = 0;
  for (let i = 0; i < email.length; i++) {
    hash = email.charCodeAt(i) + ((hash << 5) - hash);
  }
  const hue = Math.abs(hash % 360);
  return `hsl(${hue}, 60%, 40%)`;
}

const RECENT_EMAILS = ['admin@fastshopping.com', 'gerente@fastshopping.com', 'suporte@fastshopping.com'];

export default function UsuariosPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [showInvite, setShowInvite] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('viewer');
  const [removeId, setRemoveId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [emailSuggestions, setEmailSuggestions] = useState<string[]>([]);

  const debouncedSearch = useDebounce(search, 300);

  const { data, isLoading, isError, refetch } = useQuery<{ data: TenantMember[] }>({
    queryKey: ['users', debouncedSearch],
    queryFn: () => api.get('/admin/users', { ...(debouncedSearch ? { search: debouncedSearch } : {}) }),
  });

  const members = data?.data || [];

  function showToast(type: 'success' | 'error', message: string) {
    setToast({ type, message });
    setTimeout(() => setToast(null), 4000);
  }

  const inviteMutation = useMutation({
    mutationFn: (body: { email: string; role: string }) => api.post('/admin/users/invite', body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      showToast('success', 'Convite enviado com sucesso!');
      setShowInvite(false); setInviteEmail(''); setInviteRole('viewer');
    },
    onError: (err: Error) => showToast('error', err.message),
  });

  const roleMutation = useMutation({
    mutationFn: ({ id, role }: { id: string; role: string }) => api.patch(`/admin/users/${id}`, { role }),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['users'] }); showToast('success', 'Funcao atualizada!'); },
    onError: (err: Error) => showToast('error', err.message),
  });

  const removeMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/admin/users/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      showToast('success', 'Usuario removido da loja');
      setRemoveId(null);
    },
    onError: (err: Error) => showToast('error', err.message),
  });

  function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    if (!inviteEmail) return;
    inviteMutation.mutate({ email: inviteEmail, role: inviteRole });
  }

  function handleEmailInput(email: string) {
    setInviteEmail(email);
    if (email.length > 2) {
      const suggestions = RECENT_EMAILS.filter(e => e.toLowerCase().includes(email.toLowerCase()));
      setEmailSuggestions(suggestions);
    } else {
      setEmailSuggestions([]);
    }
  }

  const selectedRoleInfo = ROLE_CONFIG[inviteRole] || ROLE_CONFIG.viewer;

  if (isError) {
    return <ErrorState title="Erro ao carregar" message="Nao foi possivel carregar a lista de usuarios." onRetry={() => refetch()} />;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Usuarios</h1>
          <p className="text-ink-500 text-sm mt-1">Gerencie os membros da loja</p>
        </div>
        <button onClick={() => setShowInvite(true)}
          className="inline-flex items-center gap-2 bg-accent text-ink-950 px-4 py-2 rounded-xl text-sm font-semibold hover:shadow-md transition-all">
          <UserPlus className="h-4 w-4" /> Convidar Usuario
        </button>
      </div>

      {toast && (
        <div className={`p-3 rounded-md text-sm flex items-center gap-2 animate-fadeIn ${
          toast.type === 'success' ? 'bg-green-50 border border-green-200 text-green-700' : 'bg-red-50 border border-red-200 text-red-700'
        }`}>
          {toast.message}
          <button onClick={() => setToast(null)} className="ml-auto text-xs underline">Fechar</button>
        </div>
      )}

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-400" />
        <input type="text" value={search} onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar por nome ou email..." className="input-admin w-full pl-10" />
      </div>

      {isLoading && <Skeleton className="h-64" />}

      {!isLoading && !isError && members.length === 0 && (
        <EmptyState
          icon={<Shield className="h-12 w-12" />}
          title="Nenhum membro"
          description="Convide usuarios para acessar o painel admin."
          action={<button onClick={() => setShowInvite(true)} className="btn-admin inline-flex items-center gap-2"><UserPlus className="h-4 w-4" /> Convidar</button>}
        />
      )}

      {!isLoading && members.length > 0 && (
        <div className="card-admin overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-white border-b border-ink-200">
                <tr>
                  <th className="text-left px-4 py-3 font-medium text-ink-500">Usuario</th>
                  <th className="text-left px-4 py-3 font-medium text-ink-500">Funcao</th>
                  <th className="text-left px-4 py-3 font-medium text-ink-500">Status</th>
                  <th className="text-left px-4 py-3 font-medium text-ink-500">Ultimo acesso</th>
                  <th className="text-right px-4 py-3 font-medium text-ink-500">Acoes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-200">
                {members.map((m) => {
                  const roleInfo = ROLE_CONFIG[m.role] || { label: m.role, variant: 'neutral' as const, color: 'var(--ink-500)' };
                  const initials = m.name ? m.name.charAt(0).toUpperCase() : m.email.charAt(0).toUpperCase();
                  return (
                    <tr key={m.id} className="hover:bg-white transition">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="relative">
                            <div
                              className="w-9 h-9 rounded-full flex items-center justify-center font-bold text-sm"
                              style={{ backgroundColor: avatarBg(m.email), color: avatarFg(m.email) }}
                            >
                              {initials}
                            </div>
                            {(m.is_online || m.role === 'owner') && (
                              <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-green-500 border-2 border-white" />
                            )}
                          </div>
                          <div>
                            <div className="font-medium">{m.name || '--'}</div>
                            <div className="text-xs text-ink-400 flex items-center gap-1">
                              <Mail className="h-3 w-3" /> {m.email}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <Tooltip content={roleInfo.description}>
                          <div className="flex items-center gap-2">
                            <Badge variant={roleInfo.variant}>{roleInfo.label}</Badge>
                          </div>
                        </Tooltip>
                      </td>
                      <td className="px-4 py-3">
                        {m.role !== 'owner' && (
                          <select
                            value={m.role}
                            onChange={(e) => roleMutation.mutate({ id: m.id, role: e.target.value })}
                            disabled={roleMutation.isPending}
                            className="input-admin text-xs py-1 px-2 w-28"
                          >
                            {Object.entries(ROLE_CONFIG).filter(([k]) => k !== 'customer').map(([key, info]) => (
                              <option key={key} value={key}>{info.label}</option>
                            ))}
                          </select>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {m.last_login_at ? (
                          <span className="text-xs text-ink-500">
                            {new Date(m.last_login_at).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: '2-digit' })}
                            {' '}
                            {new Date(m.last_login_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        ) : (
                          <span className="text-xs text-ink-400">
                            <Calendar className="h-3 w-3 inline mr-1" />
                            {new Date(m.joined_at).toLocaleDateString('pt-BR')}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button onClick={() => setRemoveId(m.id)}
                          className="p-1.5 rounded-lg text-ink-400 hover:text-[var(--danger)] hover:bg-[var(--danger-tint)] transition-colors"
                          title="Remover">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Invite Modal */}
      {showInvite && (
        <div className="fixed inset-0 bg-ink-950/28 flex items-center justify-center z-50">
          <div className="bg-white border border-ink-200 rounded-xl p-6 w-full max-w-md shadow-2xl">
            <h3 className="text-lg font-bold mb-4">Convidar Usuario</h3>
            <form onSubmit={handleInvite} className="space-y-4">
              <div>
                <label className="block text-sm text-ink-500 mb-1">Email</label>
                <div className="relative">
                  <input
                    type="email"
                    className="input-admin w-full"
                    value={inviteEmail}
                    onChange={(e) => handleEmailInput(e.target.value)}
                    placeholder="usuario@email.com"
                    required
                    autoFocus
                    list="email-suggestions"
                  />
                  {emailSuggestions.length > 0 && (
                    <div className="absolute z-10 mt-1 w-full bg-white border border-ink-200 rounded-lg shadow-lg max-h-40 overflow-y-auto">
                      {emailSuggestions.map(e => (
                        <button
                          key={e}
                          type="button"
                          onClick={() => { setInviteEmail(e); setEmailSuggestions([]); }}
                          className="w-full text-left px-3 py-2 text-sm hover:bg-ink-50"
                        >
                          <Mail className="h-3.5 w-3.5 inline mr-2 text-ink-400" /> {e}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
              <div>
                <label className="block text-sm text-ink-500 mb-1">Funcao</label>
                <select className="input-admin w-full" value={inviteRole} onChange={(e) => setInviteRole(e.target.value)}>
                  {Object.entries(ROLE_CONFIG).filter(([k]) => k !== 'customer' && k !== 'owner').map(([key, info]) => (
                    <option key={key} value={key}>{info.label}</option>
                  ))}
                </select>
                <div className="mt-2 p-2.5 rounded-lg bg-ink-50 border border-ink-200 text-xs text-ink-500">
                  <p className="font-semibold text-ink-700">{selectedRoleInfo.label}:</p>
                  <p>{selectedRoleInfo.description}</p>
                </div>
              </div>
              <div className="flex gap-3 justify-end pt-2">
                <button type="button" onClick={() => setShowInvite(false)} className="px-4 py-2 text-sm text-ink-500 hover:text-ink-950">Cancelar</button>
                <button type="submit" disabled={inviteMutation.isPending || !inviteEmail} className="btn-admin px-4 py-2 text-sm disabled:opacity-50 inline-flex items-center gap-2">
                  {inviteMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
                  Convidar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Remove Confirmation */}
      {removeId && (
        <div className="fixed inset-0 bg-ink-950/28 flex items-center justify-center z-50">
          <div className="bg-white border border-ink-200 rounded-xl p-6 w-full max-w-md shadow-2xl">
            <h3 className="text-lg font-bold mb-1">Remover Usuario</h3>
            <p className="text-sm text-ink-500 mb-4">Tem certeza que deseja remover este usuario da loja?</p>
            <div className="flex gap-3 justify-end">
              <button onClick={() => setRemoveId(null)} className="px-4 py-2 text-sm text-ink-500 hover:text-ink-950">Cancelar</button>
              <button onClick={() => removeMutation.mutate(removeId)} disabled={removeMutation.isPending}
                className="px-4 py-2 text-sm bg-red-500 text-white rounded-xl font-semibold hover:bg-red-600 disabled:opacity-50 inline-flex items-center gap-2">
                {removeMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                Remover
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
