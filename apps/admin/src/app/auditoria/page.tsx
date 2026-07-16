'use client';

import { useState, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Search, FileText, ChevronLeft, ChevronRight, Download,
  X, List, Clock, FileJson, FileSpreadsheet, Calendar
} from 'lucide-react';
import { useDebounce } from '@fastshopping/ui';
import { api } from '@/lib/api';
import { Badge } from '@/components/ui/Badge';
import { AuditTimeline } from '@/components/audit/AuditTimeline';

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

const ENTITY_TYPES = ['product', 'order', 'category', 'brand', 'promotion', 'coupon', 'user', 'settings', 'review', 'inventory'];
const ACTION_TYPES = ['CREATE', 'UPDATE', 'DELETE', 'LOGIN', 'LOGOUT', 'STATUS_CHANGE'];

const DATE_PRESETS = [
  { label: 'Hoje', value: 'today' },
  { label: '7 dias', value: '7d' },
  { label: '30 dias', value: '30d' },
  { label: '90 dias', value: '90d' },
  { label: 'Personalizado', value: 'custom' },
];

function applyDatePreset(preset: string): { from: string; to: string } {
  const today = new Date();
  const to = today.toISOString().split('T')[0];
  let from = to;
  if (preset === '7d') {
    const d = new Date(today); d.setDate(d.getDate() - 7);
    from = d.toISOString().split('T')[0];
  } else if (preset === '30d') {
    const d = new Date(today); d.setDate(d.getDate() - 30);
    from = d.toISOString().split('T')[0];
  } else if (preset === '90d') {
    const d = new Date(today); d.setDate(d.getDate() - 90);
    from = d.toISOString().split('T')[0];
  }
  return { from, to };
}

function exportCSV(entries: AuditEntry[]) {
  const header = 'Data/Hora,Usuario,Email,Acao,Entidade,ID Entidade,IP,Detalhes\n';
  const rows = entries.map(e => {
    const details = e.details ? JSON.stringify(e.details).replace(/"/g, '""') : '';
    return [
      new Date(e.created_at).toISOString(),
      e.user_name,
      e.user_email,
      e.action,
      e.entity_type,
      e.entity_id,
      e.ip_address,
      `"${details}"`,
    ].join(',');
  }).join('\n');
  const blob = new Blob(['\uFEFF' + header + rows], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = `auditoria-${new Date().toISOString().split('T')[0]}.csv`; a.click();
  URL.revokeObjectURL(url);
}

function exportJSON(entries: AuditEntry[]) {
  const blob = new Blob([JSON.stringify(entries, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = `auditoria-${new Date().toISOString().split('T')[0]}.json`; a.click();
  URL.revokeObjectURL(url);
}

export default function AuditoriaPage() {
  const [viewMode, setViewMode] = useState<'table' | 'timeline'>('table');
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [entityFilters, setEntityFilters] = useState<Set<string>>(new Set());
  const [actionFilters, setActionFilters] = useState<Set<string>>(new Set());
  const [datePreset, setDatePreset] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const debouncedSearch = useDebounce(search, 300);

  const dateRange = datePreset && datePreset !== 'custom' ? applyDatePreset(datePreset) : { from: dateFrom, to: dateTo };

  const { data, isLoading, isError } = useQuery<AuditResponse>({
    queryKey: ['audit', page, debouncedSearch, Array.from(entityFilters), Array.from(actionFilters), dateRange.from, dateRange.to],
    queryFn: () =>
      api.get('/admin/audit', {
        page, per_page: 20,
        ...(debouncedSearch ? { user_name: debouncedSearch } : {}),
        ...(entityFilters.size > 0 ? { entity_type: Array.from(entityFilters).join(',') } : {}),
        ...(actionFilters.size > 0 ? { action: Array.from(actionFilters).join(',') } : {}),
        ...(dateRange.from ? { date_from: dateRange.from } : {}),
        ...(dateRange.to ? { date_to: dateRange.to } : {}),
      }),
  });

  const entries = data?.data || [];
  const total = data?.meta?.total || 0;
  const totalPages = Math.ceil(total / 20);

  function toggleEntityFilter(et: string) {
    const next = new Set(entityFilters);
    if (next.has(et)) next.delete(et); else next.add(et);
    setEntityFilters(next); setPage(1);
  }
  function toggleActionFilter(a: string) {
    const next = new Set(actionFilters);
    if (next.has(a)) next.delete(a); else next.add(a);
    setActionFilters(next); setPage(1);
  }
  function setPreset(preset: string) {
    if (preset === 'custom') {
      setDatePreset('custom');
    } else {
      setDatePreset(preset);
      const range = applyDatePreset(preset);
      setDateFrom(range.from);
      setDateTo(range.to);
      setPage(1);
    }
  }
  function resetFilters() {
    setSearch(''); setEntityFilters(new Set()); setActionFilters(new Set());
    setDatePreset(''); setDateFrom(''); setDateTo(''); setPage(1);
  }

  const hasFilters = search || entityFilters.size > 0 || actionFilters.size > 0 || datePreset;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Auditoria</h1>
          <p className="text-ink-500 text-sm mt-1">Registro de acoes administrativas no sistema</p>
        </div>
        {/* View toggle + export */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex rounded-lg border border-ink-200 overflow-hidden">
            <button onClick={() => setViewMode('table')}
              className={`px-3 py-1.5 text-xs font-semibold transition-colors ${viewMode === 'table' ? 'bg-accent text-ink-950' : 'bg-white text-ink-500'}`}>
              <List className="h-3.5 w-3.5 inline mr-1" /> Tabela
            </button>
            <button onClick={() => setViewMode('timeline')}
              className={`px-3 py-1.5 text-xs font-semibold transition-colors ${viewMode === 'timeline' ? 'bg-accent text-ink-950' : 'bg-white text-ink-500'}`}>
              <Clock className="h-3.5 w-3.5 inline mr-1" /> Timeline
            </button>
          </div>
          <div className="flex gap-1">
            <button onClick={() => exportCSV(entries)}
              className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-ink-200 bg-white hover:border-accent flex items-center gap-1"
              title="Exportar CSV">
              <FileSpreadsheet className="h-3.5 w-3.5" /> CSV
            </button>
            <button onClick={() => exportJSON(entries)}
              className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-ink-200 bg-white hover:border-accent flex items-center gap-1"
              title="Exportar JSON">
              <FileJson className="h-3.5 w-3.5" /> JSON
            </button>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="card-admin p-4 space-y-3">
        <div className="flex flex-wrap gap-3 items-end">
          <div className="flex-1 min-w-[200px]">
            <label className="block text-xs text-ink-500 mb-1">Buscar por usuario</label>
            <div className="relative">
              <Search className="input-leading-icon" />
              <input type="text" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                placeholder="Nome ou email..." className="input-admin has-leading-icon w-full" />
            </div>
          </div>

          {/* Date presets */}
          <div>
            <label className="block text-xs text-ink-500 mb-1">Periodo</label>
            <div className="flex gap-1 flex-wrap">
              {DATE_PRESETS.map(p => (
                <button key={p.value}
                  onClick={() => setPreset(p.value)}
                  className={`px-2.5 py-1.5 rounded-lg text-[10px] font-semibold transition-colors whitespace-nowrap ${
                    datePreset === p.value ? 'bg-accent text-ink-950' : 'bg-white border border-ink-200 text-ink-500 hover:border-accent'
                  }`}>
                  {p.label}
                </button>
              ))}
            </div>
            {datePreset === 'custom' && (
              <div className="flex gap-2 mt-2">
                <input type="date" className="input-admin text-xs py-1" value={dateFrom} onChange={(e) => { setDateFrom(e.target.value); setPage(1); }} />
                <input type="date" className="input-admin text-xs py-1" value={dateTo} onChange={(e) => { setDateTo(e.target.value); setPage(1); }} />
              </div>
            )}
          </div>
        </div>

        {/* Entity chips */}
        <div>
          <label className="block text-xs text-ink-500 mb-1">Entidade</label>
          <div className="flex flex-wrap gap-1.5">
            {ENTITY_TYPES.map(et => (
              <button key={et} onClick={() => toggleEntityFilter(et)}
                className={`px-2 py-1 rounded-lg text-[10px] font-semibold border transition-all ${
                  entityFilters.has(et) ? 'bg-green-50 text-green-700 border-accent' : 'bg-white text-ink-500 border-ink-200 hover:border-accent'
                }`}>
                {et} {entityFilters.has(et) && <X className="h-3 w-3 inline ml-1" />}
              </button>
            ))}
          </div>
        </div>

        {/* Action chips */}
        <div>
          <label className="block text-xs text-ink-500 mb-1">Acao</label>
          <div className="flex flex-wrap gap-1.5">
            {ACTION_TYPES.map(a => (
              <button key={a} onClick={() => toggleActionFilter(a)}
                className={`px-2 py-1 rounded-lg text-[10px] font-semibold border transition-all ${
                  actionFilters.has(a) ? 'bg-green-50 text-green-700 border-accent' : 'bg-white text-ink-500 border-ink-200 hover:border-accent'
                }`}>
                {a} {actionFilters.has(a) && <X className="h-3 w-3 inline ml-1" />}
              </button>
            ))}
          </div>
        </div>

        {hasFilters && (
          <button onClick={resetFilters} className="text-xs text-green-700 hover:underline">Limpar todos os filtros</button>
        )}
      </div>

      {isError && (
        <div className="card-admin p-8 text-center">
          <p className="text-sm text-[var(--danger)] mb-3">Erro ao carregar dados de auditoria.</p>
        </div>
      )}

      {isLoading && (
        <div className="card-admin p-12">
          <div className="h-96 animate-pulse rounded bg-ink-50" />
        </div>
      )}

      {!isLoading && !isError && entries.length === 0 && (
        <div className="card-admin p-12 text-center">
          <FileText className="w-12 h-12 mx-auto mb-3 text-ink-400" />
          <p className="text-ink-500">Nenhum registro de auditoria encontrado</p>
        </div>
      )}

      {/* Table view */}
      {!isLoading && viewMode === 'table' && entries.length > 0 && (
        <div className="card-admin overflow-hidden">
          <div className="overflow-x-hidden md:overflow-x-auto">
            <table className="w-full text-sm block md:table">
              <thead className="hidden md:table-header-group bg-white border-b border-ink-200">
                <tr>
                  <th className="text-left px-4 py-3 font-medium text-ink-500">Data/Hora</th>
                  <th className="text-left px-4 py-3 font-medium text-ink-500">Usuario</th>
                  <th className="text-left px-4 py-3 font-medium text-ink-500">Acao</th>
                  <th className="text-left px-4 py-3 font-medium text-ink-500">Entidade</th>
                  <th className="text-left px-4 py-3 font-medium text-ink-500 w-12"></th>
                </tr>
              </thead>
              <tbody className="block md:table-row-group divide-y divide-ink-200">
                {entries.map((entry) => (
                  <tr key={entry.id} onClick={() => setExpandedId(expandedId === entry.id ? null : entry.id)}
                    className="block md:table-row mb-4 md:mb-0 border border-ink-200 md:border-0 rounded-lg md:rounded-none p-4 md:p-0 bg-white md:bg-transparent shadow-sm md:shadow-none hover:bg-ink-50 transition cursor-pointer">
                    <td className="flex md:table-cell items-center justify-between px-0 md:px-4 py-2 md:py-3 border-b border-ink-100 md:border-0 text-ink-500 text-xs">
                      <div className="md:hidden font-medium text-ink-500 mr-4">Data/Hora</div>
                      {new Date(entry.created_at).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' })}
                    </td>
                    <td className="flex md:table-cell items-center justify-between px-0 md:px-4 py-2 md:py-3 border-b border-ink-100 md:border-0">
                      <div className="md:hidden font-medium text-ink-500 mr-4">Usuario</div>
                      <div className="text-right md:text-left">
                        <div className="font-medium">{entry.user_name}</div>
                        <div className="text-xs text-ink-400">{entry.user_email}</div>
                      </div>
                    </td>
                    <td className="flex md:table-cell items-center justify-between px-0 md:px-4 py-2 md:py-3 border-b border-ink-100 md:border-0">
                      <div className="md:hidden font-medium text-ink-500 mr-4">Acao</div>
                      <Badge variant={entry.action === 'DELETE' ? 'danger' : entry.action === 'CREATE' ? 'accent' : entry.action === 'LOGIN' ? 'info' : 'neutral'}>
                        {entry.action}
                      </Badge>
                    </td>
                    <td className="flex md:table-cell items-center justify-between px-0 md:px-4 py-2 md:py-3 border-b border-ink-100 md:border-0 text-ink-500 capitalize text-xs">
                      <div className="md:hidden font-medium text-ink-500 mr-4">Entidade</div>
                      {entry.entity_type}
                    </td>
                    <td className="flex md:table-cell items-center justify-between px-0 md:px-4 py-2 md:py-3 border-b border-ink-100 md:border-0 last:border-0 text-ink-400">
                      <div className="md:hidden font-medium text-ink-500 mr-4">Detalhes</div>
                      {expandedId === entry.id ? '▲' : '▼'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Expanded detail rows - now rendered inline */}
          {!isLoading && viewMode === 'table' && expandedId && (
            <div className="px-4 md:px-6 py-4 bg-ink-50 border-t border-ink-200">
              {(() => {
                const entry = entries.find(e => e.id === expandedId);
                if (!entry) return null;
                return (
                  <div className="space-y-2 text-xs">
                    <div className="flex flex-wrap gap-x-6 gap-y-1">
                      <span className="text-ink-400">ID da Entidade: </span>
                      <code className="font-mono text-ink-950 bg-white px-1.5 py-0.5 rounded">{entry.entity_id}</code>
                      <span className="text-ink-400 ml-4">IP: </span>
                      <code className="font-mono text-ink-500">{entry.ip_address}</code>
                    </div>
                    {entry.details && (
                      <div>
                        <span className="text-ink-400">Detalhes (JSON):</span>
                        <pre className="mt-1 text-[11px] font-mono text-ink-600 bg-white p-3 rounded border border-ink-200 overflow-x-auto max-h-40">
                          {JSON.stringify(entry.details, null, 2)}
                        </pre>
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-ink-200 bg-white">
              <span className="text-sm text-ink-500">Total: {total} registros</span>
              <div className="flex items-center gap-2">
                <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1}
                  className="p-1 rounded hover:bg-ink-50 disabled:opacity-50 text-ink-500">
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <span className="text-sm px-2 text-ink-500">{page} / {totalPages}</span>
                <button onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page >= totalPages}
                  className="p-1 rounded hover:bg-ink-50 disabled:opacity-50 text-ink-500">
                  <ChevronRight className="w-5 h-5" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Timeline view */}
      {!isLoading && viewMode === 'timeline' && (
        <div className="card-admin p-6">
          <AuditTimeline entries={entries} />
          {totalPages > 1 && (
            <div className="flex items-center justify-between mt-6 pt-4 border-t border-ink-200">
              <span className="text-sm text-ink-500">Total: {total} registros</span>
              <div className="flex items-center gap-2">
                <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1}
                  className="p-1 rounded hover:bg-ink-50 disabled:opacity-50 text-ink-500">
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <span className="text-sm px-2 text-ink-500">{page} / {totalPages}</span>
                <button onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page >= totalPages}
                  className="p-1 rounded hover:bg-ink-50 disabled:opacity-50 text-ink-500">
                  <ChevronRight className="w-5 h-5" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
