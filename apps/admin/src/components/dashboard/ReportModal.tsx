'use client';

import { useState } from 'react';
import { FileText, Download, Printer, Loader2, X } from 'lucide-react';

interface ReportData {
  period: string;
  kpis: {
    gross_revenue: number;
    total_orders: number;
    average_ticket: number;
    paid_orders: number;
    canceled_orders: number;
    total_products: number;
    low_stock_products: number;
  };
  topProducts: Array<{ name: string; revenue: number; quantity: number }>;
  revenueByDay: Array<{ date: string; revenue: number }>;
}

interface ReportModalProps {
  data: ReportData;
  onClose: () => void;
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
}

export function ReportModal({ data, onClose }: ReportModalProps) {
  const [generating, setGenerating] = useState(false);

  function handlePrint() {
    setGenerating(true);
    setTimeout(() => {
      window.print();
      setGenerating(false);
    }, 200);
  }

  function handleExportCSV() {
    const rows = [
      ['Métrica', 'Valor'],
      ['Período', data.period],
      ['Faturamento Bruto', formatCurrency(data.kpis.gross_revenue)],
      ['Pedidos Totais', data.kpis.total_orders.toString()],
      ['Ticket Médio', formatCurrency(data.kpis.average_ticket)],
      ['Pedidos Pagos', data.kpis.paid_orders.toString()],
      ['Pedidos Cancelados', data.kpis.canceled_orders.toString()],
      ['Total de Produtos', data.kpis.total_products.toString()],
      ['Estoque Baixo', data.kpis.low_stock_products.toString()],
      [],
      ['Top Produtos', '', ''],
      ['Nome', 'Receita', 'Unidades'],
      ...data.topProducts.map((p) => [p.name, formatCurrency(p.revenue), p.quantity.toString()]),
    ];

    const csv = rows.map((r) => r.map((c) => `"${c}"`).join(',')).join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `relatorio-thuram-${data.period}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div
      className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Gerar relatório"
    >
      <div
        className="bg-[#1A1A1A] border border-[#2E2E2E] rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-[#2E2E2E] no-print">
          <h2 className="text-lg font-bold flex items-center gap-2">
            <FileText className="h-5 w-5 text-gold" /> Relatório — {data.period}
          </h2>
          <div className="flex items-center gap-2">
            <button
              onClick={handleExportCSV}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-surface border border-border rounded-lg text-xs text-[#A0A0A0] hover:text-gold transition-colors"
              aria-label="Exportar relatório como CSV"
            >
              <Download className="h-3.5 w-3.5" /> CSV
            </button>
            <button
              onClick={handlePrint}
              disabled={generating}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-gold text-[#0A0A0A] rounded-lg text-xs font-semibold hover:shadow-gold transition-all disabled:opacity-50"
              aria-label="Imprimir relatório"
            >
              {generating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Printer className="h-3.5 w-3.5" />}
              Imprimir / PDF
            </button>
            <button onClick={onClose} className="p-1 text-[#A0A0A0] hover:text-white" aria-label="Fechar relatório">
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Printable content */}
        <div className="p-6 print-content">
          {/* Logo + title for print */}
          <div className="hidden print:block text-center mb-6">
            <h1 className="text-xl font-bold">THURAM CELL — Relatório Gerencial</h1>
            <p className="text-sm text-gray-500">Período: {data.period} — Gerado em {new Date().toLocaleDateString('pt-BR')}</p>
          </div>

          {/* KPIs Grid */}
          <h3 className="text-sm font-semibold text-[#A0A0A0] uppercase mb-3">Indicadores Chave</h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
            {[
              { label: 'Faturamento', value: formatCurrency(data.kpis.gross_revenue) },
              { label: 'Pedidos', value: data.kpis.total_orders.toString() },
              { label: 'Ticket Médio', value: formatCurrency(data.kpis.average_ticket) },
              { label: 'Pagos', value: data.kpis.paid_orders.toString() },
              { label: 'Cancelados', value: data.kpis.canceled_orders.toString() },
              { label: 'Produtos', value: data.kpis.total_products.toString() },
              { label: 'Estoque Baixo', value: data.kpis.low_stock_products.toString() },
              { label: 'Taxa Pgto', value: data.kpis.total_orders > 0 ? `${((data.kpis.paid_orders / data.kpis.total_orders) * 100).toFixed(1)}%` : '—' },
            ].map((kpi) => (
              <div key={kpi.label} className="bg-surface/50 p-3 rounded-lg text-center">
                <p className="text-[10px] text-[#707070] uppercase">{kpi.label}</p>
                <p className="text-lg font-bold mt-0.5">{kpi.value}</p>
              </div>
            ))}
          </div>

          {/* Top Products Table */}
          <h3 className="text-sm font-semibold text-[#A0A0A0] uppercase mb-3">Top Produtos por Receita</h3>
          <div className="overflow-x-auto mb-6">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#2E2E2E] text-left">
                  <th className="px-3 py-2 text-xs text-[#A0A0A0]">#</th>
                  <th className="px-3 py-2 text-xs text-[#A0A0A0]">Produto</th>
                  <th className="px-3 py-2 text-xs text-[#A0A0A0] text-right">Receita</th>
                  <th className="px-3 py-2 text-xs text-[#A0A0A0] text-right">Unidades</th>
                </tr>
              </thead>
              <tbody>
                {data.topProducts.slice(0, 10).map((p, i) => (
                  <tr key={p.name} className="border-b border-[#2E2E2E]/50">
                    <td className="px-3 py-2 text-[#707070]">{i + 1}</td>
                    <td className="px-3 py-2 font-medium">{p.name}</td>
                    <td className="px-3 py-2 text-right text-gold font-semibold">{formatCurrency(p.revenue)}</td>
                    <td className="px-3 py-2 text-right text-[#A0A0A0]">{p.quantity}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Revenue summary */}
          {data.revenueByDay.length > 0 && (
            <>
              <h3 className="text-sm font-semibold text-[#A0A0A0] uppercase mb-3">Receita Diária</h3>
              <div className="grid grid-cols-7 gap-1 mb-4">
                {data.revenueByDay.slice(-14).map((d) => {
                  const maxRev = Math.max(...data.revenueByDay.map((r) => r.revenue), 1);
                  const intensity = Math.round((d.revenue / maxRev) * 100);
                  return (
                    <div
                      key={d.date}
                      className="text-center p-2 rounded-lg"
                      style={{ background: `rgba(201,168,76,${intensity / 200})` }}
                      title={`${new Date(d.date).toLocaleDateString('pt-BR')} — ${formatCurrency(d.revenue)}`}
                    >
                      <p className="text-[9px] text-[#707070]">
                        {new Date(d.date).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}
                      </p>
                      <p className="text-xs font-semibold">
                        {d.revenue >= 1000 ? `${(d.revenue / 1000).toFixed(1)}k` : d.revenue.toFixed(0)}
                      </p>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {/* Footer */}
          <div className="text-center text-[10px] text-[#707070] pt-4 border-t border-[#2E2E2E] mt-6">
            Thuram Cell Admin — Relatório gerado em {new Date().toLocaleString('pt-BR')} — v0.1.0
          </div>
        </div>
      </div>
    </div>
  );
}
