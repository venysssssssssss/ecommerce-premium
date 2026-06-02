'use client';

import { useState, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Search, FileText, ChevronLeft, ChevronRight, ChevronDown, ChevronUp, Copy, Check, Download, UserX } from 'lucide-react';
import { useDebounce, Skeleton } from '@fastshopping/ui';
import { api } from '@/lib/api';

interface AuditEntry {
  id: string;
  user_name: string;
  user_email: string;
  action: string;
  entity_type: string;
  entity_id: string;
  details: Record<string, unknown> | null;
  description?: string;
  ip_address: string;
  created_at: string;
}

interface AuditResponse {
  data: AuditEntry[];
  meta: { page: number; per_page: number; total: number };
}

const ENTITY_TYPES = ['', 'product', 'order', 'category', 'brand', 'promotion', 'coupon', 'user', 'settings', 'review', 'inventory'];
const ACTION_TYPES = ['', 'CREATE', 'UPDATE', 'DELETE', 'LOGIN', 'LOGOUT', 'STATUS_CHANGE'];

export default function AuditoriaPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [entityFilter, setEntityFilter] = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [lgpdEmail, setLgpdEmail] = useState('');
  const [showExportModal, setShowExportModal] = useState(false);
  const [showAnonymizeModal, setShowAnonymizeModal] = useState(false);
  const [lgpdToast, setLgpdToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const debouncedSearch = useDebounce(search, 300);

  const { data, isLoading, isError } = useQuery<AuditResponse>({
    queryKey: ['audit', page, debouncedSearch, entityFilter, actionFilter, dateFrom, dateTo],
    queryFn: () =>
      api.get('/admin/audit', {
        page, per_page: 20,
        ...(debouncedSearch ? { user_name: debouncedSearch } : {}),
        ...(entityFilter ? { entity_type: entityFilter } : {}),
        ...(actionFilter ? { action: actionFilter } : {}),
        ...(dateFrom ? { date_from: dateFrom } : {}),
        ...(dateTo ? { date_to: dateTo } : {}),
      }),
  });

  const entries = data?.data || [];
  const total = data?.meta?.total || 0;
  const totalPages = Math.ceil(total / 20);

  function toggleExpand(id: string) {
    setExpandedId(expandedId === id ? null : id);
  }

  async function copyDetails(text: string, id: string) {
    await navigator.clipboard.writeText(text);
    setCopied(id);
    setTimeout(() => setCopied(null), 2000);
  }

  function formatDetails(details: unknown): string {
    if (!details) return '';
    if (typeof details === 'string') return details;
    try { return JSON.stringify(details, null, 2); } catch { return String(details); }
  }

  function renderDiff(details: Record<string, unknown> | null) {
    if (!details) return null;
    const before = details.before as Record<string, unknown> | undefined;
    const after = details.after as Record<string, unknown> | undefined;
    if (!before && !after) return null;

    const allKeys = new Set([
      ...Object.keys(before || {}),
      ...Object.keys(after || {}),
    ]);

    const changes: { key: string; old: string; new_: string; changed: boolean }[] = [];
    allKeys.forEach(key => {
      const oldVal = before ? JSON.stringify(before[key] ?? '') : '';
      const newVal = after ? JSON.stringify(after[key] ?? '') : '';
      changes.push({ key, old: oldVal, new_: newVal, changed: oldVal !== newVal });
    });

    if (changes.filter(c => c.changed).length === 0) return null;

    return (
      <div className="mt-2 border border-[#2E2E2E] rounded-lg overflow-hidden">
        <div className="px-3 py-1.5 bg-[#1A1A1A] border-b border-[#2E2E2E] flex gap-4">
          <span className="text-xs font-medium text-red-400 flex-1">Antes</span>
          <span className="text-xs font-medium text-green-400 flex-1">Depois</span>
        </div>
        <div className="divide-y divide-[#2E2E2E]">
          {changes.filter(c => c.changed).map(c => (
            <div key={c.key} className="grid grid-cols-2 gap-0">
              <div className="px-3 py-1.5 bg-red-500/5 text-xs font-mono">
                <span className="text-[#707070]">{c.key}: </span>
                <span className="text-red-400">{c.old}</span>
              </div>
              <div className="px-3 py-1.5 bg-green-500/5 text-xs font-mono">
                <span className="text-[#707070]">{c.key}: </span>
                <span className="text-green-400">{c.new_}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  async function handleExport() {
    try {
      const res = await api.get('/admin/lgpd/export', { user_email: lgpdEmail });
      setLgpdToast({ type: 'success', message: `Dados exportados com sucesso` });
      setShowExportModal(false);
      setLgpdEmail('');
    } catch (err: unknown) {
      setLgpdToast({ type: 'error', message: (err as Error).message });
    }
  }

  async function handleAnonymize() {
    try {
      await api.post('/admin/lgpd/anonymize', { user_email: lgpdEmail });
      setLgpdToast({ type: 'success', message: `Usuário ${lgpdEmail} anonimizado` });
      setShowAnonymizeModal(false);
      setLgpdEmail('');
    } catch (err: unknown) {
      setLgpdToast({ type: 'error', message: (err as Error).message });
    }
  }

  function resetFilters() {
    setSearch(''); setEntityFilter(''); setActionFilter('');
    setDateFrom(''); setDateTo(''); setPage(1);
  }

  const hasFilters = search || entityFilter || actionFilter || dateFrom || dateTo;

  if (isError) {
    return (
      <div className="p-4 bg-red-50 border border-red-200 text-red-700 rounded-lg">
        Erro ao carregar dados de auditoria.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Auditoria</h1>
        <p className="text-premium-muted text-sm mt-1">Registro de ações administrativas no sistema</p>
      </div>

      {lgpdToast && (
        <div className={`p-3 rounded-md text-sm flex items-center gap-2 ${
          lgpdToast.type === 'success' ? 'bg-green-50 border border-green-200 text-green-700' : 'bg-red-50 border border-red-200 text-red-700'
        }`}>
          {lgpdToast.message}
          <button onClick={() => setLgpdToast(null)} className="ml-auto text-xs underline">Fechar</button>
        </div>
      )}

      {/* Filters bar */}
      <div className="card-admin p-4">
        <div className="flex flex-wrap gap-3 items-end">
          <div className="flex-1 min-w-[200px]">
            <label className="block text-xs text-premium-muted mb-1">Buscar por usuário</label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#707070]" />
              <input
                type="text" value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                placeholder="Nome ou email..."
                className="input-admin w-full pl-10"
              />
            </div>
          </div>
          <div className="min-w-[140px]">
            <label className="block text-xs text-premium-muted mb-1">Entidade</label>
            <select className="input-admin w-full" value={entityFilter} onChange={(e) => { setEntityFilter(e.target.value); setPage(1); }}>
              <option value="">Todas</option>
              {ENTITY_TYPES.filter(Boolean).map((et) => (
                <option key={et} value={et}>{et}</option>
              ))}
            </select>
          </div>
          <div className="min-w-[140px]">
            <label className="block text-xs text-premium-muted mb-1">Ação</label>
            <select className="input-admin w-full" value={actionFilter} onChange={(e) => { setActionFilter(e.target.value); setPage(1); }}>
              <option value="">Todas</option>
              {ACTION_TYPES.filter(Boolean).map((a) => (
                <option key={a} value={a}>{a}</option>
              ))}
            </select>
          </div>
          <div className="min-w-[130px]">
            <label className="block text-xs text-premium-muted mb-1">De</label>
            <input type="date" className="input-admin w-full" value={dateFrom} onChange={(e) => { setDateFrom(e.target.value); setPage(1); }} />
          </div>
          <div className="min-w-[130px]">
            <label className="block text-xs text-premium-muted mb-1">Até</label>
            <input type="date" className="input-admin w-full" value={dateTo} onChange={(e) => { setDateTo(e.target.value); setPage(1); }} />
          </div>
          {hasFilters && (
            <button onClick={resetFilters} className="text-xs text-gold hover:underline mb-1">Limpar filtros</button>
          )}
        </div>
      </div>

      {/* Table */}
      {isLoading && <Skeleton className="h-96" />}

      {!isLoading && entries.length === 0 && (
        <div className="card-admin p-12 text-center">
          <FileText className="w-12 h-12 mx-auto mb-3 text-[#707070]" />
          <p className="text-premium-muted">Nenhum registro de auditoria encontrado</p>
        </div>
      )}

      {!isLoading && entries.length > 0 && (
        <div className="card-admin overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#1A1A1A] border-b border-[#2E2E2E]">
                <tr>
                  <th className="text-left px-4 py-3 font-medium text-[#A0A0A0]">Data/Hora</th>
                  <th className="text-left px-4 py-3 font-medium text-[#A0A0A0]">Usuário</th>
                  <th className="text-left px-4 py-3 font-medium text-[#A0A0A0]">Ação</th>
                  <th className="text-left px-4 py-3 font-medium text-[#A0A0A0]">Entidade</th>
                  <th className="text-left px-4 py-3 font-medium text-[#A0A0A0] w-12"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2E2E2E]">
                {entries.map((entry) => (
                  <>
                    <tr
                      key={entry.id}
                      onClick={() => toggleExpand(entry.id)}
                      className="hover:bg-[#1A1A1A] transition cursor-pointer"
                    >
                      <td className="px-4 py-3 text-[#A0A0A0] whitespace-nowrap">
                        {new Date(entry.created_at).toLocaleString('pt-BR', {
                          day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit',
                        })}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium">{entry.user_name}</div>
                        <div className="text-xs text-[#707070]">{entry.user_email}</div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-block px-2 py-0.5 rounded-full text-xs font-medium bg-blue-500/10 text-blue-400 border border-blue-500/20">
                          {entry.action}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-[#A0A0A0] capitalize">{entry.entity_type}</td>
                      <td className="px-4 py-3 text-[#707070]">
                        {expandedId === entry.id ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                      </td>
                    </tr>
                    {expandedId === entry.id && (
                      <tr key={`${entry.id}-detail`} className="bg-[#1A1A1A]">
                        <td colSpan={5} className="px-6 py-4">
                          <div className="space-y-3">
                            <div>
                              <span className="text-xs text-[#707070]">ID da Entidade:</span>
                              <code className="ml-2 text-xs font-mono text-[#F5F5F5] bg-[#242424] px-2 py-1 rounded">{entry.entity_id}</code>
                            </div>
                            <div>
                              <span className="text-xs text-[#707070]">IP:</span>
                              <code className="ml-2 text-xs font-mono text-[#A0A0A0]">{entry.ip_address}</code>
                            </div>
                            {(entry.details || entry.description) && (
                              <div>
                                <div className="flex items-center justify-between mb-1">
                                  <span className="text-xs text-[#707070]">Detalhes:</span>
                                  <button
                                    onClick={(e) => { e.stopPropagation(); copyDetails(formatDetails(entry.details || entry.description), entry.id); }}
                                    className="flex items-center gap-1 text-xs text-gold hover:underline"
                                  >
                                    {copied === entry.id ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                                    {copied === entry.id ? 'Copiado!' : 'Copiar'}
                                  </button>
                                </div>
                                <pre className="text-xs font-mono text-[#A0A0A0] bg-[#121212] p-3 rounded border border-[#2E2E2E] overflow-x-auto max-h-60">
                                  {formatDetails(entry.details || entry.description)}
                                </pre>
                                {entry.details && renderDiff(entry.details as Record<string, unknown>)}
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                  </>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-[#2E2E2E] bg-[#1A1A1A]">
              <span className="text-sm text-[#A0A0A0]">Total: {total} registros</span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page <= 1}
                  className="p-1 rounded hover:bg-[#242424] disabled:opacity-50 disabled:cursor-not-allowed text-[#A0A0A0]"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <span className="text-sm px-2 text-[#A0A0A0]">{page} / {totalPages}</span>
                <button
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page >= totalPages}
                  className="p-1 rounded hover:bg-[#242424] disabled:opacity-50 disabled:cursor-not-allowed text-[#A0A0A0]"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* LGPD Section */}
      <div className="card-admin p-6">
        <h2 className="text-sm font-semibold mb-4 flex items-center gap-2">
          <FileText className="h-4 w-4 text-gold" /> Ações LGPD
        </h2>
        <div className="flex flex-wrap gap-3">
          <button onClick={() => setShowExportModal(true)} className="btn-admin inline-flex items-center gap-2">
            <Download className="h-4 w-4" /> Exportar Dados
          </button>
          <button onClick={() => setShowAnonymizeModal(true)} className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold bg-red-500/10 text-red-400 border border-red-500/20 hover:bg-red-500/20 transition-colors">
            <UserX className="h-4 w-4" /> Anonimizar Usuário
          </button>
        </div>
      </div>

      {/* Export Modal */}
      {showExportModal && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50">
          <div className="bg-[#1A1A1A] border border-[#2E2E2E] rounded-xl p-6 w-full max-w-md">
            <h3 className="text-lg font-bold mb-4">Exportar Dados (LGPD)</h3>
            <label className="block text-sm text-premium-muted mb-1">Email do usuário</label>
            <input
              ref={inputRef}
              type="email"
              className="input-admin w-full mb-4"
              value={lgpdEmail}
              onChange={(e) => setLgpdEmail(e.target.value)}
              placeholder="cliente@email.com"
              autoFocus
            />
            <div className="flex gap-3 justify-end">
              <button onClick={() => setShowExportModal(false)} className="px-4 py-2 text-sm text-[#A0A0A0] hover:text-white">Cancelar</button>
              <button onClick={handleExport} disabled={!lgpdEmail} className="btn-admin px-4 py-2 text-sm disabled:opacity-50">
                <Download className="h-4 w-4 inline mr-1" /> Exportar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Anonymize Modal */}
      {showAnonymizeModal && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50">
          <div className="bg-[#1A1A1A] border border-[#2E2E2E] rounded-xl p-6 w-full max-w-md">
            <h3 className="text-lg font-bold mb-1">Anonimizar Usuário (LGPD)</h3>
            <p className="text-sm text-red-400 mb-4">Esta ação é irreversível. Todos os dados pessoais do usuário serão substituídos por valores anônimos.</p>
            <label className="block text-sm text-premium-muted mb-1">Email do usuário</label>
            <input
              type="email"
              className="input-admin w-full mb-4"
              value={lgpdEmail}
              onChange={(e) => setLgpdEmail(e.target.value)}
              placeholder="cliente@email.com"
            />
            <div className="flex gap-3 justify-end">
              <button onClick={() => setShowAnonymizeModal(false)} className="px-4 py-2 text-sm text-[#A0A0A0] hover:text-white">Cancelar</button>
              <button onClick={handleAnonymize} disabled={!lgpdEmail} className="px-4 py-2 text-sm bg-red-500 text-white rounded-xl font-semibold disabled:opacity-50 hover:bg-red-600 transition-colors">
                <UserX className="h-4 w-4 inline mr-1" /> Anonimizar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
