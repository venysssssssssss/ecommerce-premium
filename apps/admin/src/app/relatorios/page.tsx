'use client';

import { useMemo, useState, useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  BarChart3,
  Download,
  FileText,
  Calendar,
  Loader2,
  Package,
  Users,
  ShoppingBag,
  Table2,
  ArrowUp,
  ArrowDown,
} from 'lucide-react';
import { api } from '@/lib/api';
import { useToast } from '@/hooks/useToast';
import { PermissionGate } from '@/hooks/usePermission';
import { Badge } from '@/components/ui/Badge';
import { downloadXlsx } from '@/lib/xlsx-export';

// ── Types ────────────────────────────────────────────────────

type ReportType = 'sales' | 'products' | 'customers';
type SortDir = 'asc' | 'desc';

interface ReportDef {
  key: ReportType;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  columns: string[];
  endpoint: string;
  extract: (resp: Record<string, unknown>) => Record<string, unknown>[];
}

// ── Helpers ──────────────────────────────────────────────────

function formatCurrency(v: number) {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(v);
}

// ── Report definitions ───────────────────────────────────────

const REPORTS: Record<ReportType, ReportDef> = {
  sales: {
    key: 'sales',
    label: 'Vendas',
    description: 'Pedidos pagos no periodo com cliente, valor e status',
    icon: ShoppingBag,
    columns: ['Pedido', 'Cliente', 'Status', 'Total', 'Data'],
    endpoint: '/admin/orders',
    extract: (resp) =>
      ((resp as any)?.data || []).map(
        (o: any) => ({
          Pedido: o.order_number,
          Cliente: o.customer_name,
          Status: o.status,
          Total: o.total,
          Data: new Date(o.created_at).toLocaleDateString('pt-BR'),
        }),
      ),
  },
  products: {
    key: 'products',
    label: 'Produtos mais vendidos',
    description: 'Ranking dos produtos por receita no periodo',
    icon: Package,
    columns: ['Produto', 'Unidades', 'Receita'],
    endpoint: '/admin/dashboard',
    extract: (resp) =>
      ((resp as any)?.data?.top_products || []).map(
        (p: any) => ({
          Produto: p.name,
          Unidades: p.units ?? p.quantity,
          Receita: p.revenue,
        }),
      ),
  },
  customers: {
    key: 'customers',
    label: 'Clientes',
    description: 'Base de clientes com total gasto e numero de pedidos',
    icon: Users,
    columns: ['Nome', 'E-mail', 'Pedidos', 'Total gasto'],
    endpoint: '/admin/customers',
    extract: (resp) =>
      ((resp as any)?.data || []).map(
        (c: any) => ({
          Nome: c.name,
          'E-mail': c.email,
          Pedidos: c.orders_count ?? c.total_orders ?? 0,
          'Total gasto': c.total_spent ?? 0,
        }),
      ),
  },
};

// ── Number format detection ───────────────────────────────────

function isNumericCol(
  col: string,
  rows: Record<string, unknown>[],
): boolean {
  if (rows.length === 0) return false;
  const val = rows[0][col];
  return typeof val === 'number';
}

function getNumberCols(rows: Record<string, unknown>[]): string[] {
  if (rows.length === 0) return [];
  return Object.keys(rows[0]).filter((col) => isNumericCol(col, rows));
}

// ── CSV / PDF helpers ────────────────────────────────────────

function toCSV(rows: Record<string, unknown>[]): string {
  if (rows.length === 0) return '';
  const headers = Object.keys(rows[0]);
  return [
    '\uFEFF' + headers.join(','),
    ...rows.map((r) =>
      headers.map((h) => JSON.stringify((r as Record<string, unknown>)[h] ?? '')).join(','),
    ),
  ].join('\n');
}

function downloadFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function generatePDF(title: string, rows: Record<string, unknown>[]) {
  if (rows.length === 0) return;
  const headers = Object.keys(rows[0]);
  const win = window.open('', '_blank');
  if (!win) return;
  const tableHtml = `
    <table style="width:100%;border-collapse:collapse;font-family:sans-serif;font-size:12px;">
      <thead>
        <tr>${headers
          .map(
            (h) =>
              `<th style="text-align:left;border-bottom:2px solid #333;padding:8px;">${h}</th>`,
          )
          .join('')}</tr>
      </thead>
      <tbody>
        ${rows
          .map(
            (r) =>
              `<tr>${headers
                .map(
                  (h) =>
                    `<td style="border-bottom:1px solid #ddd;padding:8px;">${(r as Record<string, unknown>)[h] ?? ''}</td>`,
                )
                .join('')}</tr>`,
          )
          .join('')}
      </tbody>
    </table>`;
  win.document.write(`<!doctype html><html><head><title>${title}</title></head><body style="font-family:sans-serif;">
    <div style="display:flex;align-items:center;gap:12px;margin-bottom:16px;border-bottom:2px solid #00875C;padding-bottom:12px;">
      <svg width="36" height="36" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="40" height="40" rx="10" fill="#00875C"/>
        <path d="M10 22l6-12 6 12-6 8-6-8z" fill="white" opacity="0.9"/>
        <path d="M18 22l6-12 6 12-6 8-6-8z" fill="white" opacity="0.7"/>
      </svg>
      <div>
        <h1 style="font-size:20px;color:#00875C;margin:0;">FastShopping</h1>
        <p style="font-size:12px;color:#666;margin:4px 0 0;">${title}</p>
      </div>
    </div>
    <p style="font-family:sans-serif;color:#666;font-size:12px;">Gerado em ${new Date().toLocaleString('pt-BR')}</p>
    ${tableHtml}
    <script>window.print();</script>
  </body></html>`);
  win.document.close();
}

// ── Main Page ─────────────────────────────────────────────────

export default function RelatoriosPage() {
  const toast = useToast();
  const [reportType, setReportType] = useState<ReportType>('sales');
  const [dateFrom, setDateFrom] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return d.toISOString().slice(0, 10);
  });
  const [dateTo, setDateTo] = useState(
    () => new Date().toISOString().slice(0, 10),
  );
  const [sortCol, setSortCol] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<SortDir>('asc');

  const def = REPORTS[reportType];

  const { data, isLoading, isFetching, refetch } = useQuery<Record<string, unknown>>({
    queryKey: ['report', reportType, dateFrom, dateTo],
    queryFn: () => {
      if (reportType === 'sales') {
        return api.get(def.endpoint, {
          date_from: dateFrom,
          date_to: dateTo,
          per_page: 500,
        });
      }
      if (reportType === 'products') {
        const days = Math.max(
          1,
          Math.round(
            (new Date(dateTo).getTime() - new Date(dateFrom).getTime()) /
              86400000,
          ),
        );
        return api.get(def.endpoint, { period: days });
      }
      return api.get(def.endpoint, { per_page: 500 });
    },
    enabled: false,
  });

  const extracted = useMemo(
    () => (data ? def.extract(data) : []),
    [data, def],
  );

  const numberCols = useMemo(() => getNumberCols(extracted), [extracted]);

  // Compute min/max for numeric columns (extreme value highlighting)
  const extremes = useMemo(() => {
    const result: Record<string, { min: number; max: number }> = {};
    for (const col of numberCols) {
      const vals = extracted
        .map((r) => r[col] as number)
        .filter((v) => typeof v === 'number');
      if (vals.length > 0) {
        result[col] = {
          min: Math.min(...vals),
          max: Math.max(...vals),
        };
      }
    }
    return result;
  }, [extracted, numberCols]);

  // Sorted rows
  const sortedRows = useMemo(() => {
    if (!sortCol) return extracted;
    return [...extracted].sort((a, b) => {
      const aVal = a[sortCol];
      const bVal = b[sortCol];
      if (typeof aVal === 'number' && typeof bVal === 'number') {
        return sortDir === 'asc' ? aVal - bVal : bVal - aVal;
      }
      const aStr = String(aVal ?? '');
      const bStr = String(bVal ?? '');
      return sortDir === 'asc'
        ? aStr.localeCompare(bStr)
        : bStr.localeCompare(aStr);
    });
  }, [extracted, sortCol, sortDir]);

  const handleSort = useCallback(
    (col: string) => {
      if (sortCol === col) {
        setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
      } else {
        setSortCol(col);
        setSortDir('asc');
      }
    },
    [sortCol],
  );

  function run() {
    refetch();
  }

  function exportCSV() {
    if (extracted.length === 0) {
      toast.error('Execute o relatorio primeiro');
      return;
    }
    downloadFile(
      `${def.key}-${dateFrom}-${dateTo}.csv`,
      toCSV(extracted),
      'text/csv;charset=utf-8',
    );
    toast.success('CSV exportado');
  }

  function exportXLSX() {
    if (extracted.length === 0) {
      toast.error('Execute o relatorio primeiro');
      return;
    }
    const headers = Object.keys(extracted[0]);
    downloadXlsx(
      { headers, rows: extracted },
      `${def.key}-${dateFrom}-${dateTo}`,
    );
    toast.success('XLSX exportado');
  }

  function exportPDF() {
    if (extracted.length === 0) {
      toast.error('Execute o relatorio primeiro');
      return;
    }
    generatePDF(
      `Relatorio de ${def.label} (${dateFrom} a ${dateTo})`,
      extracted,
    );
    toast.success('PDF gerado');
  }

  return (
    <PermissionGate
      permission="manage_settings"
      fallback={<p className="text-ink-500">Sem permissao</p>}
    >
      <div>
        {/* Header */}
        <div className="flex items-center gap-3 mb-6">
          <BarChart3 className="h-6 w-6 text-green-700" />
          <h1 className="text-2xl font-bold">Relatorios</h1>
        </div>

        {/* Report type selector + filters */}
        <div className="card-admin p-6 mb-6">
          {/* 3.3.1: Visual report type selector cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-5">
            {(Object.keys(REPORTS) as ReportType[]).map((k) => {
              const r = REPORTS[k];
              const isSelected = reportType === k;
              const IconComp = r.icon;

              return (
                <button
                  key={k}
                  onClick={() => {
                    setReportType(k);
                    setSortCol(null);
                  }}
                  className={`relative text-left p-4 rounded-xl border-2 transition-all duration-200 flex items-start gap-3 ${
                    isSelected
                      ? 'border-accent bg-green-50/40 shadow-[0_0_0_4px_rgba(0,229,153,0.08)]'
                      : 'border-ink-200 bg-white hover:border-accent/40 hover:shadow-sm'
                  }`}
                >
                  {/* Icon */}
                  <div
                    className={`rounded-xl p-2.5 shrink-0 ${
                      isSelected
                        ? 'bg-green-50 text-green-700'
                        : 'bg-ink-100 text-ink-500'
                    }`}
                  >
                    <IconComp className="h-5 w-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <p
                        className={`text-sm font-bold mb-0.5 ${
                          isSelected ? 'text-green-700' : 'text-ink-950'
                        }`}
                      >
                        {r.label}
                      </p>
                      {isSelected && (
                        <Badge variant="accent" size="sm">
                          Ativo
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-ink-500 leading-relaxed">
                      {r.description}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Date filters + actions */}
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label className="block text-xs text-ink-500 mb-1">
                <Calendar className="h-3 w-3 inline mr-1" />
                Data inicio
              </label>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="bg-white border border-ink-200 rounded-lg px-3 py-2 text-sm focus:border-accent focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs text-ink-500 mb-1">
                Data fim
              </label>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="bg-white border border-ink-200 rounded-lg px-3 py-2 text-sm focus:border-accent focus:outline-none"
              />
            </div>
            <div className="flex-1" />
            <button
              onClick={run}
              disabled={isFetching}
              className="inline-flex items-center gap-2 px-4 py-2 bg-accent text-ink-950 rounded-lg text-sm font-semibold hover:shadow-md transition-all disabled:opacity-50"
            >
              {isFetching ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <BarChart3 className="h-4 w-4" />
              )}
              Gerar relatorio
            </button>
            <button
              onClick={exportCSV}
              className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-ink-200 text-ink-950 rounded-lg text-sm font-semibold hover:border-accent transition-colors"
            >
              <Download className="h-4 w-4" /> CSV
            </button>
            <button
              onClick={exportXLSX}
              className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-ink-200 text-ink-950 rounded-lg text-sm font-semibold hover:border-accent transition-colors"
            >
              <Table2 className="h-4 w-4" /> XLSX
            </button>
            <button
              onClick={exportPDF}
              className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-ink-200 text-ink-950 rounded-lg text-sm font-semibold hover:border-accent transition-colors"
            >
              <FileText className="h-4 w-4" /> PDF
            </button>
          </div>
        </div>

        {/* Preview table */}
        <div className="card-admin overflow-hidden">
          <div className="px-6 py-4 border-b border-ink-200 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold">{def.label}</h2>
              <p className="text-xs text-ink-500">
                {sortedRows.length} registro(s)
                {sortCol && (
                  <span className="ml-2 text-ink-400">
                    ordenado por {sortCol} ({sortDir === 'asc' ? 'asc' : 'desc'})
                  </span>
                )}
              </p>
            </div>
          </div>
          <div className="overflow-x-auto">
            {isLoading ? (
              <div className="p-12 text-center text-ink-500">
                <Loader2 className="h-6 w-6 mx-auto animate-spin" />
                <p className="text-xs mt-2">Carregando...</p>
              </div>
            ) : sortedRows.length === 0 ? (
              <div className="p-12 text-center text-ink-500 text-sm">
                <FileText className="h-8 w-8 mx-auto mb-2 opacity-50" />
                Clique em &quot;Gerar relatorio&quot; para visualizar
              </div>
            ) : (
              <table className="w-full">
                <thead>
                  <tr className="border-b border-ink-200 bg-ink-50/50 text-left">
                    {Object.keys(sortedRows[0]).map((h) => (
                      <th key={h} className="px-4 py-3 text-xs font-medium text-ink-500 uppercase">
                        <button
                          onClick={() => handleSort(h)}
                          className="inline-flex items-center gap-1 hover:text-ink-950 transition-colors"
                        >
                          {h}
                          {sortCol === h ? (
                            sortDir === 'asc' ? (
                              <ArrowUp className="h-3 w-3" />
                            ) : (
                              <ArrowDown className="h-3 w-3" />
                            )
                          ) : (
                            <span className="h-3 w-3" />
                          )}
                        </button>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {sortedRows.slice(0, 100).map((r, i) => (
                    <tr
                      key={i}
                      className="border-b border-ink-200 hover:bg-ink-50 text-sm"
                    >
                      {Object.entries(r).map(([k, v]) => {
                        const val = v as unknown;
                        const isNum = typeof val === 'number';
                        const isCurrency =
                          k.toLowerCase().includes('total') ||
                          k.toLowerCase().includes('receita') ||
                          k.toLowerCase().includes('gasto');

                        // Extreme value highlighting
                        let highlightStyle = '';
                        if (isNum && extremes[k]) {
                          if (val === extremes[k].max && extremes[k].max !== extremes[k].min) {
                            highlightStyle = 'bg-green-50 text-green-700 font-semibold';
                          } else if (val === extremes[k].min && extremes[k].max !== extremes[k].min) {
                            highlightStyle = 'bg-[var(--danger-tint)] text-[var(--danger)] font-semibold';
                          }
                        }

                        return (
                          <td
                            key={k}
                            className={`px-4 py-2.5 ${highlightStyle}`}
                          >
                            {isCurrency
                              ? formatCurrency(val as number)
                              : String(val ?? '')}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {sortedRows.length > 100 && (
              <p className="px-4 py-3 text-xs text-ink-500 text-center border-t border-ink-200">
                Exibindo primeiros 100 de {sortedRows.length}. Exporte para ver
                completo.
              </p>
            )}
          </div>
        </div>
      </div>
    </PermissionGate>
  );
}
