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
} from 'lucide-react';
import { api } from '@/lib/api';

interface ImportResult {
  created: number;
  errors: string[];
}

export default function ImportarProdutosPage() {
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [error, setError] = useState('');
  const [dragActive, setDragActive] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  function handleFile(f: File | undefined) {
    if (!f) return;
    if (!f.name.endsWith('.csv')) {
      setError('Apenas arquivos CSV são aceitos.');
      return;
    }
    if (f.size > 10 * 1024 * 1024) {
      setError('Arquivo excede 10MB.');
      return;
    }
    setFile(f);
    setError('');
    setResult(null);
  }

  async function handleUpload() {
    if (!file) return;
    setUploading(true);
    setError('');
    setResult(null);

    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await api.upload<{ data: ImportResult }>('/admin/bulk/products/import', formData);
      setResult(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao importar arquivo.');
    } finally {
      setUploading(false);
    }
  }

  async function handleExport() {
    try {
      const token = localStorage.getItem('thuram_admin_token');
      const storeSlug = localStorage.getItem('thuram_admin_store_slug');
      const apiBase = process.env.NEXT_PUBLIC_API_URL || '/api/v1';
      const headers: Record<string, string> = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;
      if (storeSlug) headers['X-Store-Slug'] = storeSlug;

      const res = await fetch(`${apiBase}/admin/bulk/products/export`, { headers });
      if (!res.ok) throw new Error('Erro ao exportar');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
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
    setResult(null);
    setError('');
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
            Faça upload de um arquivo CSV para criar produtos em lote.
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
              O CSV deve ter cabeçalho na primeira linha. Colunas aceitas:
            </p>
            <div className="overflow-x-auto">
              <table className="text-xs text-ink-500 mt-2">
                <thead>
                  <tr className="border-b border-ink-200">
                    <th className="text-left py-1.5 pr-4 font-semibold text-ink-950">Coluna</th>
                    <th className="text-left py-1.5 pr-4 font-semibold text-ink-950">Obrigatório</th>
                    <th className="text-left py-1.5 font-semibold text-ink-950">Descrição</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    ['name', 'Sim', 'Nome do produto'],
                    ['slug', 'Não', 'Slug (auto-gerado se vazio)'],
                    ['price', 'Não', 'Preço (ex: 299.90)'],
                    ['sku', 'Não', 'SKU da variante (auto se vazio)'],
                    ['description', 'Não', 'Descrição curta'],
                    ['category', 'Não', 'Categoria do produto'],
                    ['brand', 'Não', 'Marca do produto'],
                    ['stock', 'Não', 'Quantidade em estoque'],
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

      {/* Upload zone */}
      <div className="card-admin p-6">
        {!result ? (
          <>
            <div
              onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
              onDragLeave={() => setDragActive(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragActive(false);
                handleFile(e.dataTransfer.files[0]);
              }}
              onClick={() => inputRef.current?.click()}
              className={`upload-zone ${dragActive ? 'upload-zone-active' : ''} ${file ? 'border-accent/30' : ''}`}
              role="button"
              tabIndex={0}
              aria-label="Arraste um arquivo CSV ou clique para selecionar"
              onKeyDown={(e) => { if (e.key === 'Enter') inputRef.current?.click(); }}
            >
              {file ? (
                <div className="flex items-center justify-center gap-3">
                  <FileSpreadsheet className="h-8 w-8 text-green-700" />
                  <div className="text-left">
                    <p className="text-sm font-medium">{file.name}</p>
                    <p className="text-xs text-ink-500">
                      {(file.size / 1024).toFixed(1)} KB
                    </p>
                  </div>
                  <button
                    onClick={(e) => { e.stopPropagation(); reset(); }}
                    className="p-1 text-ink-500 hover:text-[var(--danger)] transition-colors"
                    aria-label="Remover arquivo"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <>
                  <Upload className={`h-8 w-8 mx-auto mb-2 ${dragActive ? 'text-green-700' : 'text-ink-400'}`} />
                  <p className="text-sm text-ink-500">
                    {dragActive ? 'Solte aqui!' : 'Arraste um arquivo CSV ou clique para selecionar'}
                  </p>
                  <p className="text-xs text-ink-400 mt-1">CSV até 10MB</p>
                </>
              )}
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

            <div className="mt-4 flex justify-end">
              <button
                onClick={handleUpload}
                disabled={!file || uploading}
                className="btn-primary inline-flex items-center gap-2 px-6 py-2.5 text-sm disabled:opacity-50"
              >
                {uploading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Importando...
                  </>
                ) : (
                  <>
                    <Upload className="h-4 w-4" />
                    Importar Produtos
                  </>
                )}
              </button>
            </div>
          </>
        ) : (
          /* Result */
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className={`p-2 rounded-full ${result.errors.length === 0 ? 'bg-green-50' : 'bg-[#FFF4E5]'}`}>
                {result.errors.length === 0 ? (
                  <CheckCircle className="h-6 w-6 text-green-700" />
                ) : (
                  <AlertCircle className="h-6 w-6 text-[#A66A00]" />
                )}
              </div>
              <div>
                <p className="font-semibold">Importação concluída</p>
                <p className="text-sm text-ink-500">
                  {result.created} produto(s) criado(s)
                  {result.errors.length > 0 && ` · ${result.errors.length} erro(s)`}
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
                className="btn-primary inline-flex items-center gap-2 px-6 py-2 text-sm"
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
