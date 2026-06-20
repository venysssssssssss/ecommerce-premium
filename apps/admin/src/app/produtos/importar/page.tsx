'use client';

import { useState, useRef } from 'react';
import Link from 'next/link';
import {
  Upload,
  FileSpreadsheet,
  Download,
  Loader2,
  CheckCircle,
  AlertCircle,
  ArrowLeft,
  X,
  Info,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { api } from '@/lib/api';

type Step = 'upload' | 'preview' | 'confirm' | 'result';

interface ImportResult {
  created: number;
  errors: string[];
}

export default function ImportarProdutosPage() {
  const [file, setFile] = useState<File | null>(null);
  const [step, setStep] = useState<Step>('upload');
  const [preview, setPreview] = useState<{ headers: string[]; rows: string[][] } | null>(null);
  const [importErrors, setImportErrors] = useState<{ row: number; message: string }[]>([]);
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [error, setError] = useState('');
  const [dragActive, setDragActive] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const STEPS: { key: Step; label: string }[] = [
    { key: 'upload', label: 'Upload' },
    { key: 'preview', label: 'Preview' },
    { key: 'confirm', label: 'Confirmar' },
    { key: 'result', label: 'Resultado' },
  ];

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

  function handleFile(f: File | undefined) {
    if (!f) return;
    if (!f.name.endsWith('.csv')) {
      setError('Apenas arquivos CSV s\u00e3o aceitos.');
      return;
    }
    if (f.size > 10 * 1024 * 1024) {
      setError('Arquivo excede 10MB.');
      return;
    }
    setFile(f);
    setError('');

    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = ev.target?.result as string;
      const parsed = parseCSV(text);
      setPreview(parsed);
      setStep('preview');
    };
    reader.readAsText(f);
  }

  function handleValidate() {
    if (!preview) return;
    const errors: { row: number; message: string }[] = [];
    const expected = ['name', 'Nome'];
    const hasName = preview.headers.some(h => expected.includes(h));
    if (!hasName) {
      errors.push({ row: 0, message: 'Coluna "Nome" ou "name" obrigatoria' });
    }
    if (preview.rows.length === 0) {
      errors.push({ row: 0, message: 'Nenhuma linha encontrada' });
    }
    setImportErrors(errors);
    setStep('confirm');
  }

  async function handleUpload() {
    if (!file || !preview) return;
    setUploading(true);
    setError('');

    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await api.upload<{ data: ImportResult }>('/admin/bulk/products/import', formData);
      setResult(res.data);
    } catch (err) {
      setResult({ created: 0, errors: [err instanceof Error ? err.message : 'Erro ao importar arquivo.'] });
    } finally {
      setUploading(false);
      setStep('result');
    }
  }

  async function handleExport() {
    try {
      const token = localStorage.getItem('fastshopping_admin_token');
      const storeSlug = localStorage.getItem('fastshopping_admin_store_slug');
      const apiBase = process.env.NEXT_PUBLIC_API_URL || '/api/v1';
      const headers: Record<string, string> = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;
      if (storeSlug) headers['X-Store-Slug'] = storeSlug;

      const res = await fetch(`${apiBase}/admin/bulk/products/export`, { headers });
      if (!res.ok) throw new Error('Erro ao exportar');
      const blob = await res.blob();

      // Add UTF-8 BOM for Excel compatibility
      const text = await blob.text();
      const bomBlob = new Blob(['\uFEFF' + text], { type: 'text/csv;charset=utf-8' });

      const url = URL.createObjectURL(bomBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `products-export-${Date.now()}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao exportar.');
    }
  }

  function reset() {
    setFile(null);
    setPreview(null);
    setResult(null);
    setImportErrors([]);
    setError('');
    setStep('upload');
    if (inputRef.current) inputRef.current.value = '';
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <Link
            href="/produtos"
            className="inline-flex items-center gap-1.5 text-xs text-ink-500 hover:text-green-700 transition-colors mb-2"
          >
            <ArrowLeft className="h-3 w-3" /> Voltar aos Produtos
          </Link>
          <p className="text-xs uppercase tracking-[0.24em] text-green-700">Produtos</p>
          <h1 className="text-2xl font-bold">Importar CSV em Massa</h1>
          <p className="text-sm text-ink-500">
            Faca upload de um arquivo CSV para criar produtos em lote.
          </p>
        </div>
        <button
          onClick={handleExport}
          className="inline-flex items-center gap-2 rounded-xl border border-ink-200 px-4 py-2 text-sm font-semibold hover:border-accent/60 transition-colors"
        >
          <Download className="h-4 w-4" /> Exportar Produtos (CSV)
        </button>
      </div>

      {/* Instructions */}
      <div className="card-admin p-5">
        <div className="flex items-start gap-3">
          <Info className="h-5 w-5 text-green-700 shrink-0 mt-0.5" />
          <div className="text-sm space-y-2">
            <p className="font-semibold">Formato do arquivo CSV</p>
            <p className="text-ink-500">
              O CSV deve ter cabecalho na primeira linha. Colunas aceitas:
            </p>
            <div className="overflow-x-auto">
              <table className="text-xs text-ink-500 mt-2">
                <thead>
                  <tr className="border-b border-ink-200">
                    <th className="text-left py-1.5 pr-4 font-semibold text-ink-950">Coluna</th>
                    <th className="text-left py-1.5 pr-4 font-semibold text-ink-950">Obrigatorio</th>
                    <th className="text-left py-1.5 font-semibold text-ink-950">Descricao</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    ['name', 'Sim', 'Nome do produto'],
                    ['slug', 'Nao', 'Slug (auto-gerado se vazio)'],
                    ['price', 'Nao', 'Preco (ex: 299.90)'],
                    ['sku', 'Nao', 'SKU da variante (auto se vazio)'],
                    ['description', 'Nao', 'Descricao curta'],
                    ['category', 'Nao', 'Categoria do produto'],
                    ['brand', 'Nao', 'Marca do produto'],
                    ['stock', 'Nao', 'Quantidade em estoque'],
                  ].map(([col, req, desc]) => (
                    <tr key={col} className="border-b border-ink-200/50">
                      <td className="py-1.5 pr-4 font-mono text-green-700">{col}</td>
                      <td className="py-1.5 pr-4">{req}</td>
                      <td className="py-1.5">{desc}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* Main card with stepper */}
      <div className="card-admin p-6">
        {/* Stepper */}
        <div className="flex items-center gap-2 mb-6 overflow-x-auto pb-2">
          {STEPS.map((s, i) => {
            const isActive = step === s.key;
            const isDone = STEPS.findIndex((x) => x.key === step) > i;
            return (
              <div key={s.key} className="flex items-center gap-2 shrink-0">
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

        {/* Step 1: Upload */}
        {step === 'upload' && (
          <div>
            <div
              onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
              onDragLeave={() => setDragActive(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragActive(false);
                handleFile(e.dataTransfer.files[0]);
              }}
              onClick={() => inputRef.current?.click()}
              className={`upload-zone ${dragActive ? 'upload-zone-active' : ''}`}
              role="button"
              tabIndex={0}
              aria-label="Arraste um arquivo CSV ou clique para selecionar"
              onKeyDown={(e) => { if (e.key === 'Enter') inputRef.current?.click(); }}
            >
              <Upload className={`h-8 w-8 mx-auto mb-2 ${dragActive ? 'text-green-700' : 'text-ink-400'}`} />
              <p className="text-sm text-ink-500">
                {dragActive ? 'Solte aqui!' : 'Arraste um arquivo CSV ou clique para selecionar'}
              </p>
              <p className="text-xs text-ink-400 mt-1">CSV ate 10MB, UTF-8 com cabecalho</p>
              <input
                ref={inputRef}
                type="file"
                accept=".csv"
                className="hidden"
                onChange={(e) => {
                  handleFile(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </div>

            {error && (
              <div className="mt-4 flex items-center gap-2 p-3 bg-[var(--danger-tint)] border border-[var(--danger)]/20 rounded-xl text-[var(--danger)] text-sm" role="alert">
                <AlertCircle className="h-4 w-4 shrink-0" />
                {error}
              </div>
            )}
          </div>
        )}

        {/* Step 2: Preview */}
        {step === 'preview' && preview && (
          <div>
            <div className="flex items-center gap-2 mb-3">
              <FileSpreadsheet className="h-5 w-5 text-green-700" />
              <p className="text-sm font-medium">{preview.rows.length} linhas encontradas</p>
              <p className="text-xs text-ink-500 ml-auto">
                Colunas: {preview.headers.join(', ')}
              </p>
            </div>
            <div className="max-h-48 overflow-y-auto mb-4 border border-ink-200 rounded-lg">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-ink-50 text-left sticky top-0">
                    <th className="px-2 py-1.5 text-ink-500 font-medium">#</th>
                    {preview.headers.map((h) => (
                      <th key={h} className="px-2 py-1.5 text-ink-500 font-medium">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {preview.rows.slice(0, 5).map((row, i) => (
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
            {preview.rows.length > 5 && (
              <p className="text-xs text-ink-500 mb-4">...e mais {preview.rows.length - 5} linha(s)</p>
            )}

            <div className="flex justify-end gap-2">
              <button onClick={reset} className="px-4 py-2 bg-white text-ink-500 rounded-lg text-sm hover:text-ink-950 transition-colors">
                Cancelar
              </button>
              <button onClick={handleValidate} className="px-4 py-2 bg-accent text-ink-950 rounded-lg text-sm font-semibold hover:shadow-md transition-all">
                Validar e continuar
              </button>
            </div>
          </div>
        )}

        {/* Step 3: Confirm */}
        {step === 'confirm' && preview && (
          <div>
            {importErrors.length > 0 ? (
              <div className="mb-4 px-4 py-3 bg-[var(--danger-tint)] border border-[var(--danger)]/20 rounded-xl">
                <p className="text-sm font-semibold text-[var(--danger)] mb-2 flex items-center gap-2">
                  <AlertCircle className="h-4 w-4" />
                  {importErrors.length} erro(s) encontrado(s)
                </p>
                <div className="space-y-1">
                  {importErrors.map((err, i) => (
                    <p key={i} className="text-xs text-[var(--danger)]">
                      {err.row > 0 ? `Linha ${err.row}: ` : ''}{err.message}
                    </p>
                  ))}
                </div>
              </div>
            ) : (
              <div className="mb-4 px-4 py-3 bg-green-50 border border-green-200 rounded-xl">
                <p className="text-sm text-green-700 flex items-center gap-2">
                  <CheckCircle className="h-4 w-4" />
                  Validacao concluida — {preview.rows.length} linha(s) pronta(s) para importar
                </p>
              </div>
            )}

            <div className="flex justify-end gap-2">
              <button onClick={() => setStep('preview')} className="px-4 py-2 bg-white text-ink-500 rounded-lg text-sm hover:text-ink-950 transition-colors">
                Voltar
              </button>
              <button
                onClick={handleUpload}
                disabled={importErrors.length > 0 || uploading}
                className="btn-primary inline-flex items-center gap-2 px-6 py-2.5 text-sm disabled:opacity-50 rounded-lg"
              >
                {uploading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Importando...
                  </>
                ) : (
                  <>
                    <Upload className="h-4 w-4" />
                    Importar {preview.rows.length} produtos
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {/* Step 4: Result */}
        {step === 'result' && result && (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className={`p-2 rounded-full ${result.errors.length === 0 ? 'bg-green-50' : 'bg-[var(--warning-tint)]'}`}>
                {result.errors.length === 0 ? (
                  <CheckCircle className="h-6 w-6 text-green-700" />
                ) : (
                  <AlertCircle className="h-6 w-6 text-[var(--warning)]" />
                )}
              </div>
              <div>
                <p className="font-semibold">Importacao concluida</p>
                <p className="text-sm text-ink-500">
                  {result.created} produto(s) criado(s)
                  {result.errors.length > 0 && ` \u00B7 ${result.errors.length} erro(s)`}
                </p>
              </div>
            </div>

            {result.errors.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-xs text-ink-500 uppercase font-medium">Erros encontrados</p>
                <div className="max-h-48 overflow-y-auto space-y-1 bg-ink-50 rounded-lg p-3">
                  {result.errors.map((err, i) => (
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
                onClick={reset}
                className="btn-primary inline-flex items-center gap-2 px-6 py-2 text-sm rounded-lg"
              >
                <Upload className="h-4 w-4" />
                Importar outro arquivo
              </button>
              <Link
                href="/produtos"
                className="inline-flex items-center gap-2 rounded-xl border border-ink-200 px-4 py-2 text-sm font-semibold hover:border-accent/60 transition-colors"
              >
                Ver produtos
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
