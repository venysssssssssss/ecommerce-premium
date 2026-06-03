'use client';

import { useState, useRef } from 'react';
import { X, Upload } from 'lucide-react';

interface ImportModalProps {
  onClose: () => void;
  onImport: (preview: { headers: string[]; rows: string[][] }) => Promise<void>;
}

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

export function ImportModal({ onClose, onImport }: ImportModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importPreview, setImportPreview] = useState<{ headers: string[]; rows: string[][] } | null>(null);
  const [importErrors, setImportErrors] = useState<string[]>([]);
  const [importing, setImporting] = useState(false);

  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = ev.target?.result as string;
      setImportPreview(parseCSV(text));
      setImportErrors([]);
    };
    reader.readAsText(file);
  }

  function handleDryRun() {
    if (!importPreview) return;
    const errors: string[] = [];
    const expected = ['Nome', 'SKU', 'Status', 'Categoria', 'Marca', 'Preco', 'Estoque'];
    const missing = expected.filter((h) => !importPreview.headers.includes(h));
    if (missing.length > 0) errors.push(`Colunas ausentes: ${missing.join(', ')}`);
    importPreview.rows.forEach((row, i) => {
      if (!row[0]) errors.push(`Linha ${i + 2}: Nome vazio`);
    });
    setImportErrors(errors);
  }

  async function handleImport() {
    if (!importPreview) return;
    setImporting(true);
    try {
      await onImport(importPreview);
      onClose();
    } catch {
      setImportErrors(['Erro durante importação']);
    }
    setImporting(false);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink-950/28"
      role="dialog"
      aria-modal="true"
      aria-label="Importar produtos via CSV"
    >
      <div className="card-admin w-full max-w-2xl max-h-[80vh] overflow-y-auto p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold">Importar Produtos (CSV)</h2>
          <button onClick={onClose} className="text-ink-500 hover:text-ink-950" aria-label="Fechar importação">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mb-4">
          <label htmlFor="csv-file" className="sr-only">Selecionar arquivo CSV</label>
          <input
            id="csv-file"
            ref={fileInputRef}
            type="file"
            accept=".csv"
            onChange={handleFileSelect}
            className="input-admin w-full text-sm"
          />
        </div>

        {importPreview && (
          <>
            <p className="text-sm text-ink-500 mb-2">
              {importPreview.rows.length} linhas encontradas. Colunas: {importPreview.headers.join(', ')}
            </p>
            <div className="max-h-40 overflow-y-auto mb-4 border border-ink-200 rounded-lg">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-white text-left">
                    {importPreview.headers.map((h) => (
                      <th key={h} className="px-2 py-1 text-ink-500 font-medium">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {importPreview.rows.slice(0, 5).map((row, i) => (
                    <tr key={i} className="border-t border-ink-200">
                      {row.map((cell, j) => (
                        <td key={j} className="px-2 py-1">{cell}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        {importErrors.length > 0 && (
          <div className="mb-4 px-3 py-2 bg-[var(--danger-tint)] border border-[var(--danger)]/20 rounded-lg text-xs text-[var(--danger)]" role="alert">
            <ul className="list-disc list-inside space-y-1">
              {importErrors.map((e, i) => <li key={i}>{e}</li>)}
            </ul>
          </div>
        )}

        <div className="flex justify-end gap-2">
          <button
            onClick={handleDryRun}
            disabled={!importPreview}
            className="px-4 py-2 bg-white text-ink-500 rounded-lg text-sm hover:text-ink-950 transition-colors disabled:opacity-50"
          >
            Validar
          </button>
          <button
            onClick={handleImport}
            disabled={!importPreview || importing}
            className="px-4 py-2 bg-accent text-ink-950 rounded-lg text-sm font-semibold hover:shadow-md transition-all disabled:opacity-50"
          >
            {importing ? 'Importando...' : 'Importar'}
          </button>
        </div>
      </div>
    </div>
  );
}
