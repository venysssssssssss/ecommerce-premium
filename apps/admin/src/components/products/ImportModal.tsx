'use client';

import { useState, useRef } from 'react';
import { X, Upload, FileSpreadsheet, CheckCircle, AlertCircle, ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';

interface ImportModalProps {
  onClose: () => void;
  onImport: (preview: { headers: string[]; rows: string[][] }) => Promise<void>;
}

type Step = 'upload' | 'preview' | 'confirm' | 'result';

function parseCSV(text: string): { headers: string[]; rows: string[][] } {
  const lines = text.trim().split('\n').filter(Boolean);
  const headers = lines[0].split(',').map((h) => h.trim().replace(/^"|"$/g, ''));
  const rows = lines.slice(1).map((line) => {
    const parts: string[] = [];
    let current = '';
    let inQuotes = false;
    for (const ch of line) {
      if (ch === '"') { inQuotes = !inQuotes; continue; }
      if (ch === ',' && !inQuotes) { parts.push(current.trim()); current = ''; continue; }
      current += ch;
    }
    parts.push(current.trim());
    return parts;
  });
  return { headers, rows };
}

const STEPS: { key: Step; label: string }[] = [
  { key: 'upload', label: 'Upload' },
  { key: 'preview', label: 'Preview' },
  { key: 'confirm', label: 'Confirmar' },
  { key: 'result', label: 'Resultado' },
];

export function ImportModal({ onClose, onImport }: ImportModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<Step>('upload');
  const [importPreview, setImportPreview] = useState<{ headers: string[]; rows: string[][] } | null>(null);
  const [importErrors, setImportErrors] = useState<{ row: number; message: string }[]>([]);
  const [importing, setImporting] = useState(false);
  const [resultSummary, setResultSummary] = useState<{ created: number; errors: string[] } | null>(null);

  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = ev.target?.result as string;
      setImportPreview(parseCSV(text));
      setImportErrors([]);
      setStep('preview');
    };
    reader.readAsText(file);
  }

  function handleValidate() {
    if (!importPreview) return;
    const errors: { row: number; message: string }[] = [];
    const expected = ['Nome', 'SKU', 'Status', 'Categoria', 'Marca', 'Preco', 'Estoque'];
    const headers = importPreview.headers;
    const missing = expected.filter((h) => !headers.includes(h));
    if (missing.length > 0) {
      errors.push({ row: 0, message: `Colunas ausentes: ${missing.join(', ')}` });
    }

    importPreview.rows.forEach((row, i) => {
      const nameIdx = headers.indexOf('Nome');
      if (nameIdx >= 0 && !row[nameIdx]?.trim()) {
        errors.push({ row: i + 2, message: 'Nome vazio' });
      }
      const priceIdx = headers.indexOf('Preco');
      if (priceIdx >= 0 && row[priceIdx] && isNaN(parseFloat(row[priceIdx]))) {
        errors.push({ row: i + 2, message: `Preco invalido: "${row[priceIdx]}"` });
      }
    });

    setImportErrors(errors);
    setStep('confirm');
  }

  async function handleImport() {
    if (!importPreview) return;
    setImporting(true);
    try {
      await onImport(importPreview);
      setResultSummary({ created: importPreview.rows.length, errors: [] });
    } catch (err: any) {
      setResultSummary({ created: 0, errors: [err.message || 'Erro durante importacao'] });
    }
    setImporting(false);
    setStep('result');
  }

  function handleClose() {
    setImportPreview(null);
    setImportErrors([]);
    setResultSummary(null);
    setStep('upload');
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink-950/28 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Importar produtos via CSV">
      <div className="card-admin w-full max-w-2xl max-h-[85vh] overflow-y-auto p-6 animate-fadeIn">
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold">Importar Produtos (CSV)</h2>
          <button onClick={handleClose} className="text-ink-500 hover:text-ink-950" aria-label="Fechar importacao">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Stepper */}
        <div className="flex items-center gap-2 mb-6">
          {STEPS.map((s, i) => {
            const isActive = step === s.key;
            const isDone = STEPS.findIndex((x) => x.key === step) > i;
            return (
              <div key={s.key} className="flex items-center gap-2">
                <div
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-all ${
                    isActive
                      ? 'bg-accent text-ink-950'
                      : isDone
                        ? 'bg-green-50 text-green-700'
                        : 'bg-ink-100 text-ink-500'
                  }`}
                >
                  {isDone ? <CheckCircle className="h-3 w-3" /> : <span className="text-[10px]">{i + 1}</span>}
                  <span className="hidden sm:inline">{s.label}</span>
                </div>
                {i < STEPS.length - 1 && (
                  <div className={`w-6 h-0.5 rounded ${isDone ? 'bg-green-300' : 'bg-ink-200'}`} />
                )}
              </div>
            );
          })}
        </div>

        {/* Step: Upload */}
        {step === 'upload' && (
          <div>
            <div
              className="border-2 border-dashed border-ink-200 rounded-xl p-8 text-center hover:border-accent/30 transition-colors cursor-pointer"
              onClick={() => fileInputRef.current?.click()}
              role="button"
              tabIndex={0}
              aria-label="Selecione um arquivo CSV para importar"
              onKeyDown={(e) => { if (e.key === 'Enter') fileInputRef.current?.click(); }}
            >
              <Upload className="h-8 w-8 mx-auto mb-2 text-ink-400" />
              <p className="text-sm text-ink-500">Arraste um arquivo CSV ou clique para selecionar</p>
              <p className="text-xs text-ink-400 mt-1">Formato: UTF-8 com cabecalho na primeira linha</p>
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv"
                className="hidden"
                onChange={handleFileSelect}
              />
            </div>
          </div>
        )}

        {/* Step: Preview */}
        {step === 'preview' && importPreview && (
          <div>
            <div className="flex items-center gap-2 mb-3">
              <FileSpreadsheet className="h-5 w-5 text-green-700" />
              <p className="text-sm font-medium">
                {importPreview.rows.length} linhas encontradas
              </p>
              <p className="text-xs text-ink-500 ml-auto">
                Colunas: {importPreview.headers.join(', ')}
              </p>
            </div>
            <div className="max-h-48 overflow-y-auto mb-4 border border-ink-200 rounded-lg">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-ink-50 text-left sticky top-0">
                    <th className="px-2 py-1.5 text-ink-500 font-medium">#</th>
                    {importPreview.headers.map((h) => (
                      <th key={h} className="px-2 py-1.5 text-ink-500 font-medium">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {importPreview.rows.slice(0, 5).map((row, i) => (
                    <tr key={i} className="border-t border-ink-200 hover:bg-ink-50">
                      <td className="px-2 py-1 text-ink-400">{i + 1}</td>
                      {row.map((cell, j) => (
                        <td key={j} className="px-2 py-1 max-w-[150px] truncate">{cell}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {importPreview.rows.length > 5 && (
              <p className="text-xs text-ink-500 mb-4">
                ...e mais {importPreview.rows.length - 5} linha(s)
              </p>
            )}

            <div className="flex justify-end gap-2">
              <button
                onClick={() => { setStep('upload'); setImportPreview(null); }}
                className="px-4 py-2 bg-white text-ink-500 rounded-lg text-sm hover:text-ink-950 transition-colors"
              >
                Voltar
              </button>
              <button
                onClick={handleValidate}
                className="px-4 py-2 bg-accent text-ink-950 rounded-lg text-sm font-semibold hover:shadow-md transition-all"
              >
                Validar e continuar
              </button>
            </div>
          </div>
        )}

        {/* Step: Confirm */}
        {step === 'confirm' && importPreview && (
          <div>
            {importErrors.length > 0 ? (
              <div className="mb-4 px-4 py-3 bg-[var(--danger-tint)] border border-[var(--danger)]/20 rounded-xl">
                <p className="text-sm font-semibold text-[var(--danger)] mb-2 flex items-center gap-2">
                  <AlertCircle className="h-4 w-4" />
                  {importErrors.length} erro(s) encontrado(s)
                </p>
                <div className="space-y-1 max-h-40 overflow-y-auto">
                  {importErrors.map((err, i) => (
                    <p key={i} className="text-xs text-[var(--danger)]">
                      {err.row > 0 ? `Linha ${err.row}: ` : ''}{err.message}
                    </p>
                  ))}
                </div>
                <p className="text-xs text-[var(--danger)]/70 mt-2">
                  Corrija os erros no arquivo e tente novamente
                </p>
              </div>
            ) : (
              <div className="mb-4 px-4 py-3 bg-green-50 border border-green-200 rounded-xl">
                <p className="text-sm text-green-700 flex items-center gap-2">
                  <CheckCircle className="h-4 w-4" />
                  Validacao concluida — {importPreview.rows.length} linha(s) pronta(s) para importar
                </p>
              </div>
            )}

            <div className="flex justify-end gap-2">
              <button
                onClick={() => setStep('preview')}
                className="px-4 py-2 bg-white text-ink-500 rounded-lg text-sm hover:text-ink-950 transition-colors"
              >
                Voltar
              </button>
              <button
                onClick={handleImport}
                disabled={importErrors.length > 0 || importing}
                className="px-4 py-2 bg-accent text-ink-950 rounded-lg text-sm font-semibold hover:shadow-md transition-all disabled:opacity-50 inline-flex items-center gap-2"
              >
                {importing && <Loader2 className="h-4 w-4 animate-spin" />}
                {importing ? 'Importando...' : `Importar ${importPreview.rows.length} produto(s)`}
              </button>
            </div>
          </div>
        )}

        {/* Step: Result */}
        {step === 'result' && resultSummary && (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className={`p-2 rounded-full ${resultSummary.errors.length === 0 ? 'bg-green-50' : 'bg-[var(--warning-tint)]'}`}>
                {resultSummary.errors.length === 0 ? (
                  <CheckCircle className="h-6 w-6 text-green-700" />
                ) : (
                  <AlertCircle className="h-6 w-6 text-[var(--warning)]" />
                )}
              </div>
              <div>
                <p className="font-semibold">Importacao concluida</p>
                <p className="text-sm text-ink-500">
                  {resultSummary.created} produto(s) criado(s)
                  {resultSummary.errors.length > 0 && ` \u00B7 ${resultSummary.errors.length} erro(s)`}
                </p>
              </div>
            </div>

            {resultSummary.errors.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-xs text-ink-500 uppercase font-medium">Erros encontrados</p>
                <div className="max-h-48 overflow-y-auto space-y-1 bg-ink-50 rounded-lg p-3">
                  {resultSummary.errors.map((err, i) => (
                    <div key={i} className="flex items-start gap-2 text-sm text-[var(--danger)]">
                      <AlertCircle className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                      <span>{err}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex gap-2 pt-2">
              <button
                onClick={() => { setStep('upload'); setImportPreview(null); setImportErrors([]); setResultSummary(null); }}
                className="btn-primary inline-flex items-center gap-2 px-4 py-2 text-sm rounded-lg"
              >
                <Upload className="h-4 w-4" />
                Importar outro arquivo
              </button>
              <button onClick={handleClose} className="px-4 py-2 bg-white text-ink-500 rounded-lg text-sm hover:text-ink-950 transition-colors">
                Fechar
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
