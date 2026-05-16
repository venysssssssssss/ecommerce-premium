'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Search, FileText, ChevronLeft, ChevronRight } from 'lucide-react';
import { useDebounce, Skeleton } from '@thuram/ui';
import { api } from '@/lib/api';

interface AuditEntry {
  id: string;
  user_name: string;
  user_email: string;
  action: string;
  entity_type: string;
  entity_id: string;
  details: Record<string, unknown> | null;
  ip_address: string;
  created_at: string;
}

interface AuditResponse {
  data: AuditEntry[];
  meta: { page: number; per_page: number; total: number };
}

export default function AuditoriaPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);

  const { data, isLoading, isError } = useQuery<AuditResponse>({
    queryKey: ['audit', page, debouncedSearch],
    queryFn: () =>
      api.get('/admin/audit', {
        page,
        per_page: 20,
        ...(debouncedSearch ? { user_name: debouncedSearch } : {}),
      }),
  });

  const entries = data?.data || [];
  const total = data?.meta?.total || 0;
  const totalPages = Math.ceil(total / 20);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Auditoria</h1>
        <p className="text-gray-600 mt-1">Registro de ações administrativas no sistema</p>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          placeholder="Buscar por usuário..."
          className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>

      {/* Table */}
      {isLoading && <Skeleton className="h-96" />}

      {isError && (
        <div className="p-4 bg-red-50 border border-red-200 text-red-700 rounded-lg">
          Erro ao carregar dados de auditoria.
        </div>
      )}

      {!isLoading && !isError && entries.length === 0 && (
        <div className="text-center py-12 text-gray-500">
          <FileText className="w-12 h-12 mx-auto mb-3 text-gray-300" />
          <p>Nenhum registro de auditoria encontrado</p>
        </div>
      )}

      {!isLoading && entries.length > 0 && (
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b">
                <tr>
                  <th className="text-left px-4 py-3 font-medium text-gray-700">Data/Hora</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-700">Usuário</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-700">Ação</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-700">Entidade</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-700">ID</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {entries.map((entry) => (
                  <tr key={entry.id} className="hover:bg-gray-50 transition">
                    <td className="px-4 py-3 text-gray-600 whitespace-nowrap">
                      {new Date(entry.created_at).toLocaleString('pt-BR', {
                        day: '2-digit',
                        month: '2-digit',
                        year: '2-digit',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium">{entry.user_name}</div>
                      <div className="text-xs text-gray-500">{entry.user_email}</div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-block px-2 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-blue-700">
                        {entry.action}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-600 capitalize">{entry.entity_type}</td>
                    <td className="px-4 py-3 text-gray-500 font-mono text-xs">
                      {entry.entity_id.slice(0, 12)}...
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t bg-gray-50">
              <span className="text-sm text-gray-600">
                Total: {total} registros
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page <= 1}
                  className="p-1 rounded hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <span className="text-sm px-2">
                  {page} / {totalPages}
                </span>
                <button
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page >= totalPages}
                  className="p-1 rounded hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed"
                >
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
