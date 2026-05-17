'use client';

import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { BarChart3, Download, FileText, Calendar, Loader2 } from 'lucide-react';
import { api } from '@/lib/api';
import { useToast } from '@/hooks/useToast';
import { PermissionGate } from '@/hooks/usePermission';

type ReportType = 'sales' | 'products' | 'customers';

interface ReportDef {
  key: ReportType;
  label: string;
  description: string;
  columns: string[];
  endpoint: string;
  extract: (resp: any) => Record<string, unknown>[];
}

function formatCurrency(v: number) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v);
}

const REPORTS: Record<ReportType, ReportDef> = {
  sales: {
    key: 'sales',
    label: 'Vendas',
    description: 'Pedidos pagos no período com cliente, valor e status',
    columns: ['Pedido', 'Cliente', 'Status', 'Total', 'Data'],
    endpoint: '/admin/orders',
    extract: (resp) => (resp?.data || []).map((o: any) => ({
      Pedido: o.order_number,
      Cliente: o.customer_name,
      Status: o.status,
      Total: o.total,
      Data: new Date(o.created_at).toLocaleDateString('pt-BR'),
    })),
  },
  products: {
    key: 'products',
    label: 'Produtos mais vendidos',
    description: 'Ranking dos produtos por receita no período',
    columns: ['Produto', 'Unidades', 'Receita'],
    endpoint: '/admin/dashboard',
    extract: (resp) => (resp?.data?.top_products || []).map((p: any) => ({
      Produto: p.name,
      Unidades: p.units,
      Receita: p.revenue,
    })),
  },
  customers: {
    key: 'customers',
    label: 'Clientes',
    description: 'Base de clientes com total gasto e número de pedidos',
    columns: ['Nome', 'E-mail', 'Pedidos', 'Total gasto'],
    endpoint: '/admin/customers',
    extract: (resp) => (resp?.data || []).map((c: any) => ({
      Nome: c.name,
      'E-mail': c.email,
      Pedidos: c.orders_count ?? c.total_orders ?? 0,
      'Total gasto': c.total_spent ?? 0,
    })),
  },
};

function toCSV(rows: Record<string, unknown>[]): string {
  if (rows.length === 0) return '';
  const headers = Object.keys(rows[0]);
  return ['﻿' + headers.join(','), ...rows.map((r) => headers.map((h) => JSON.stringify((r as any)[h] ?? '')).join(','))].join('\n');
}

function download(filename: string, content: string, mime: string) {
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
        <tr>${headers.map((h) => `<th style="text-align:left;border-bottom:2px solid #333;padding:8px;">${h}</th>`).join('')}</tr>
      </thead>
      <tbody>
        ${rows.map((r) => `<tr>${headers.map((h) => `<td style="border-bottom:1px solid #ddd;padding:8px;">${(r as any)[h] ?? ''}</td>`).join('')}</tr>`).join('')}
      </tbody>
    </table>`;
  win.document.write(`<!doctype html><html><head><title>${title}</title></head><body>
    <h1 style="font-family:sans-serif;color:#A8892E;">${title}</h1>
    <p style="font-family:sans-serif;color:#666;font-size:12px;">Gerado em ${new Date().toLocaleString('pt-BR')}</p>
    ${tableHtml}
    <script>window.print();</script>
  </body></html>`);
  win.document.close();
}

export default function RelatoriosPage() {
  const toast = useToast();
  const [reportType, setReportType] = useState<ReportType>('sales');
  const [dateFrom, setDateFrom] = useState(() => {
    const d = new Date(); d.setDate(d.getDate() - 30); return d.toISOString().slice(0, 10);
  });
  const [dateTo, setDateTo] = useState(() => new Date().toISOString().slice(0, 10));

  const def = REPORTS[reportType];

  const { data, isLoading, isFetching, refetch } = useQuery<any>({
    queryKey: ['report', reportType, dateFrom, dateTo],
    queryFn: () => {
      if (reportType === 'sales') {
        return api.get(def.endpoint, { date_from: dateFrom, date_to: dateTo, per_page: 500 });
      }
      if (reportType === 'products') {
        const days = Math.max(1, Math.round((new Date(dateTo).getTime() - new Date(dateFrom).getTime()) / 86400000));
        return api.get(def.endpoint, { period: days });
      }
      return api.get(def.endpoint, { per_page: 500 });
    },
    enabled: false,
  });

  const rows = useMemo(() => (data ? def.extract(data) : []), [data, def]);

  function run() {
    refetch();
  }

  function exportCSV() {
    if (rows.length === 0) { toast.error('Execute o relatório primeiro'); return; }
    download(`${def.key}-${dateFrom}-${dateTo}.csv`, toCSV(rows), 'text/csv;charset=utf-8');
    toast.success('CSV exportado');
  }

  function exportPDF() {
    if (rows.length === 0) { toast.error('Execute o relatório primeiro'); return; }
    generatePDF(`Relatório de ${def.label} (${dateFrom} a ${dateTo})`, rows);
    toast.success('PDF gerado');
  }

  return (
    <PermissionGate permission="manage_settings" fallback={<p className="text-[#A0A0A0]">Sem permissão</p>}>
      <div>
        <div className="flex items-center gap-3 mb-6">
          <BarChart3 className="h-6 w-6 text-gold" />
          <h1 className="text-2xl font-bold">Relatórios</h1>
        </div>

        <div className="card-admin p-6 mb-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-4">
            {(Object.keys(REPORTS) as ReportType[]).map((k) => {
              const r = REPORTS[k];
              return (
                <button
                  key={k}
                  onClick={() => setReportType(k)}
                  className={`text-left p-4 rounded-lg border transition-all ${reportType === k ? 'bg-gold/10 border-gold' : 'bg-[#1A1A1A] border-[#2E2E2E] hover:border-gold/50'}`}
                >
                  <p className="text-sm font-bold mb-1">{r.label}</p>
                  <p className="text-xs text-[#A0A0A0]">{r.description}</p>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label className="block text-xs text-[#A0A0A0] mb-1"><Calendar className="h-3 w-3 inline mr-1" />Data início</label>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="bg-[#1A1A1A] border border-[#2E2E2E] rounded-lg px-3 py-2 text-sm focus:border-gold focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs text-[#A0A0A0] mb-1">Data fim</label>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="bg-[#1A1A1A] border border-[#2E2E2E] rounded-lg px-3 py-2 text-sm focus:border-gold focus:outline-none"
              />
            </div>
            <div className="flex-1" />
            <button
              onClick={run}
              disabled={isFetching}
              className="inline-flex items-center gap-2 px-4 py-2 bg-gold text-[#0A0A0A] rounded-lg text-sm font-semibold hover:shadow-gold transition-all disabled:opacity-50"
            >
              {isFetching ? <Loader2 className="h-4 w-4 animate-spin" /> : <BarChart3 className="h-4 w-4" />}
              Gerar relatório
            </button>
            <button
              onClick={exportCSV}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#1A1A1A] border border-[#2E2E2E] text-[#F5F5F5] rounded-lg text-sm font-semibold hover:border-gold"
            >
              <Download className="h-4 w-4" /> CSV
            </button>
            <button
              onClick={exportPDF}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#1A1A1A] border border-[#2E2E2E] text-[#F5F5F5] rounded-lg text-sm font-semibold hover:border-gold"
            >
              <FileText className="h-4 w-4" /> PDF
            </button>
          </div>
        </div>

        <div className="card-admin overflow-hidden">
          <div className="px-6 py-4 border-b border-[#2E2E2E] flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold">{def.label}</h2>
              <p className="text-xs text-[#A0A0A0]">{rows.length} registro(s)</p>
            </div>
          </div>
          <div className="overflow-x-auto">
            {isLoading ? (
              <div className="p-12 text-center text-[#A0A0A0]"><Loader2 className="h-6 w-6 mx-auto animate-spin" /></div>
            ) : rows.length === 0 ? (
              <div className="p-12 text-center text-[#A0A0A0] text-sm">
                <FileText className="h-8 w-8 mx-auto mb-2 opacity-50" />
                Clique em "Gerar relatório" para visualizar
              </div>
            ) : (
              <table className="w-full">
                <thead>
                  <tr className="border-b border-[#2E2E2E] bg-[#0A0A0A]/40 text-left">
                    {Object.keys(rows[0]).map((h) => (
                      <th key={h} className="px-4 py-3 text-xs font-medium text-[#A0A0A0] uppercase">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.slice(0, 100).map((r, i) => (
                    <tr key={i} className="border-b border-[#2E2E2E] hover:bg-surface/30 text-sm">
                      {Object.entries(r).map(([k, v]) => (
                        <td key={k} className="px-4 py-2.5">
                          {typeof v === 'number' && (k.toLowerCase().includes('total') || k.toLowerCase().includes('receita') || k.toLowerCase().includes('gasto'))
                            ? formatCurrency(v)
                            : String(v ?? '')}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {rows.length > 100 && (
              <p className="px-4 py-3 text-xs text-[#A0A0A0] text-center border-t border-[#2E2E2E]">
                Exibindo primeiros 100 de {rows.length}. Exporte para ver completo.
              </p>
            )}
          </div>
        </div>
      </div>
    </PermissionGate>
  );
}
