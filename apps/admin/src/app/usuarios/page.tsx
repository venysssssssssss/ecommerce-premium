'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Search, UserPlus, Trash2, Shield, Mail, Calendar, Loader2 } from 'lucide-react';
import { useDebounce, Skeleton, EmptyState, ErrorState, StatusBadge } from '@fastshopping/ui';
import { api } from '@/lib/api';

interface TenantMember {
  id: string;
  user_id: string;
  name: string;
  email: string;
  role: string;
  is_active: boolean;
  joined_at: string;
  store_ids?: string[];
}

const ROLE_MAP: Record<string, { label: string; variant: 'gold' | 'info' | 'neutral' | 'success' | 'warning' | 'danger'; description: string }> = {
  owner: { label: 'Owner', variant: 'gold', description: 'Acesso total à plataforma, incluindo billing e exclusão de loja' },
  admin: { label: 'Admin', variant: 'danger', description: 'Gerencia tudo exceto billing. Pode convidar e remover usuários' },
  manager: { label: 'Manager', variant: 'info', description: 'Gerencia produtos, pedidos, estoque, promoções e clientes' },
  editor: { label: 'Editor', variant: 'success', description: 'Cria e edita produtos, categorias e conteúdo. Não acessa pedidos' },
  support: { label: 'Suporte', variant: 'warning', description: 'Visualiza pedidos e clientes. Pode responder reviews e atualizar status' },
  viewer: { label: 'Viewer', variant: 'neutral', description: 'Acesso somente leitura ao painel. Não pode modificar nada' },
  customer: { label: 'Cliente', variant: 'neutral', description: 'Acesso à área do cliente (storefront). Sem acesso ao admin' },
};

export default function UsuariosPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [showInvite, setShowInvite] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('viewer');
  const [removeId, setRemoveId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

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
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['users'] }); showToast('success', 'Função atualizada!'); },
    onError: (err: Error) => showToast('error', err.message),
  });

  const removeMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/admin/users/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      showToast('success', 'Usuário removido da loja');
      setRemoveId(null);
    },
    onError: (err: Error) => showToast('error', err.message),
  });

  function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    if (!inviteEmail) return;
    inviteMutation.mutate({ email: inviteEmail, role: inviteRole });
  }

  if (isError) {
    return <ErrorState title="Erro ao carregar" message="Não foi possível carregar a lista de usuários." onRetry={() => refetch()} />;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Usuários</h1>
          <p className="text-premium-muted text-sm mt-1">Gerencie os membros da loja</p>
        </div>
        <button
          onClick={() => setShowInvite(true)}
          className="inline-flex items-center gap-2 bg-gold text-surface-black px-4 py-2 rounded-xl text-sm font-semibold hover:shadow-gold transition-all"
        >
          <UserPlus className="h-4 w-4" /> Convidar Usuário
        </button>
      </div>

      {toast && (
        <div className={`p-3 rounded-md text-sm flex items-center gap-2 ${
          toast.type === 'success' ? 'bg-green-50 border border-green-200 text-green-700' : 'bg-red-50 border border-red-200 text-red-700'
        }`}>
          {toast.message}
          <button onClick={() => setToast(null)} className="ml-auto text-xs underline">Fechar</button>
        </div>
      )}

      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#707070]" />
        <input
          type="text" value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar por nome ou email..."
          className="input-admin w-full pl-10"
        />
      </div>

      {/* Table */}
      {isLoading && <Skeleton className="h-64" />}

      {!isLoading && !isError && members.length === 0 && (
        <EmptyState
          icon={<Shield className="h-12 w-12" />}
          title="Nenhum membro"
          description="Convide usuários para acessar o painel admin."
          action={
            <button onClick={() => setShowInvite(true)} className="btn-admin inline-flex items-center gap-2">
              <UserPlus className="h-4 w-4" /> Convidar
            </button>
          }
        />
      )}

      {!isLoading && members.length > 0 && (
        <div className="card-admin overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#1A1A1A] border-b border-[#2E2E2E]">
                <tr>
                  <th className="text-left px-4 py-3 font-medium text-[#A0A0A0]">Usuário</th>
                  <th className="text-left px-4 py-3 font-medium text-[#A0A0A0]">Função</th>
                  <th className="text-left px-4 py-3 font-medium text-[#A0A0A0]">Status</th>
                  <th className="text-left px-4 py-3 font-medium text-[#A0A0A0]">Entrada</th>
                  <th className="text-right px-4 py-3 font-medium text-[#A0A0A0]">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2E2E2E]">
                {members.map((m) => {
                  const roleInfo = ROLE_MAP[m.role] || { label: m.role, variant: 'neutral' as const };
                  return (
                    <tr key={m.id} className="hover:bg-[#1A1A1A] transition">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-gold/10 flex items-center justify-center text-gold font-semibold text-sm">
                            {m.name ? m.name.charAt(0).toUpperCase() : m.email.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <div className="font-medium">{m.name || '—'}</div>
                            <div className="text-xs text-[#707070] flex items-center gap-1">
                              <Mail className="h-3 w-3" /> {m.email}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <select
                            value={m.role}
                            onChange={(e) => roleMutation.mutate({ id: m.id, role: e.target.value })}
                            disabled={roleMutation.isPending}
                            className="input-admin text-xs py-1 px-2"
                          >
                            {Object.entries(ROLE_MAP).map(([key, info]) => (
                              <option key={key} value={key}>{info.label}</option>
                            ))}
                          </select>
                          {ROLE_MAP[m.role]?.description && (
                            <span className="text-[10px] text-[#707070] max-w-[180px] hidden lg:inline" title={ROLE_MAP[m.role].description}>
                              {ROLE_MAP[m.role].description.slice(0, 40)}...
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge variant={m.is_active ? 'success' : 'danger'}>
                          {m.is_active ? 'Ativo' : 'Inativo'}
                        </StatusBadge>
                      </td>
                      <td className="px-4 py-3 text-[#A0A0A0]">
                        <span className="flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          {new Date(m.joined_at).toLocaleDateString('pt-BR')}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => setRemoveId(m.id)}
                          className="p-1.5 rounded-lg text-[#707070] hover:text-red-400 hover:bg-red-500/10 transition-colors"
                          title="Remover"
                        >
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
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50">
          <div className="bg-[#1A1A1A] border border-[#2E2E2E] rounded-xl p-6 w-full max-w-md">
            <h3 className="text-lg font-bold mb-4">Convidar Usuário</h3>
            <form onSubmit={handleInvite} className="space-y-4">
              <div>
                <label className="block text-sm text-premium-muted mb-1">Email</label>
                <input
                  type="email"
                  className="input-admin w-full"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="usuario@email.com"
                  required
                  autoFocus
                />
              </div>
              <div>
                <label className="block text-sm text-premium-muted mb-1">Função</label>
                <select className="input-admin w-full" value={inviteRole} onChange={(e) => setInviteRole(e.target.value)}>
                  {Object.entries(ROLE_MAP).filter(([k]) => k !== 'customer').map(([key, info]) => (
                    <option key={key} value={key}>{info.label} — {info.description.slice(0, 50)}</option>
                  ))}
                </select>
              </div>
              <div className="flex gap-3 justify-end pt-2">
                <button type="button" onClick={() => setShowInvite(false)} className="px-4 py-2 text-sm text-[#A0A0A0] hover:text-white">Cancelar</button>
                <button type="submit" disabled={inviteMutation.isPending || !inviteEmail} className="btn-admin px-4 py-2 text-sm disabled:opacity-50 inline-flex items-center gap-2">
                  {inviteMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
                  Convidar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Remove Confirmation Modal */}
      {removeId && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50">
          <div className="bg-[#1A1A1A] border border-[#2E2E2E] rounded-xl p-6 w-full max-w-md">
            <h3 className="text-lg font-bold mb-1">Remover Usuário</h3>
            <p className="text-sm text-[#A0A0A0] mb-4">Tem certeza que deseja remover este usuário da loja? Esta ação pode ser desfeita convidando-o novamente.</p>
            <div className="flex gap-3 justify-end">
              <button onClick={() => setRemoveId(null)} className="px-4 py-2 text-sm text-[#A0A0A0] hover:text-white">Cancelar</button>
              <button onClick={() => removeMutation.mutate(removeId)} disabled={removeMutation.isPending} className="px-4 py-2 text-sm bg-red-500 text-white rounded-xl font-semibold hover:bg-red-600 disabled:opacity-50 inline-flex items-center gap-2">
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
