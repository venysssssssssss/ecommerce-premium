'use client';

import { useState } from 'react';
import { ChevronDown, ChevronUp, Copy, Check, User, Edit, Plus, Trash2, LogIn, LogOut, RefreshCw } from 'lucide-react';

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

const ACTION_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  CREATE: Plus,
  UPDATE: Edit,
  DELETE: Trash2,
  LOGIN: LogIn,
  LOGOUT: LogOut,
  STATUS_CHANGE: RefreshCw,
};

const ACTION_COLORS: Record<string, string> = {
  CREATE: 'text-green-700 bg-green-50 border-green-200',
  UPDATE: 'text-blue-700 bg-blue-50 border-blue-200',
  DELETE: 'text-[var(--danger)] bg-[var(--danger-tint)] border-red-200',
  LOGIN: 'text-purple-700 bg-purple-50 border-purple-200',
  LOGOUT: 'text-ink-500 bg-ink-50 border-ink-200',
  STATUS_CHANGE: 'text-[var(--warning)] bg-[var(--warning-tint)] border-orange-200',
};

function getActionIcon(action: string) {
  return ACTION_ICONS[action] || Edit;
}

function getActionColor(action: string) {
  return ACTION_COLORS[action] || 'text-ink-500 bg-ink-50 border-ink-200';
}

function formatDetails(details: unknown): string {
  if (!details) return '';
  if (typeof details === 'string') return details;
  try { return JSON.stringify(details, null, 2); } catch { return String(details); }
}

/** Side-by-side diff for before/after changes */
function DiffViewer({ details }: { details: Record<string, unknown> | null }) {
  const [mode, setMode] = useState<'side-by-side' | 'inline'>('side-by-side');

  if (!details) return null;
  const before = details.before as Record<string, unknown> | undefined;
  const after = details.after as Record<string, unknown> | undefined;
  if (!before && !after) return null;

  const allKeys = new Set([...Object.keys(before || {}), ...Object.keys(after || {})]);

  const changes: { key: string; old: string; new_: string; changed: boolean }[] = [];
  allKeys.forEach(key => {
    const oldVal = before ? JSON.stringify(before[key] ?? '', null, 2) : '';
    const newVal = after ? JSON.stringify(after[key] ?? '', null, 2) : '';
    changes.push({ key, old: oldVal, new_: newVal, changed: oldVal !== newVal });
  });

  const changedItems = changes.filter(c => c.changed);
  if (changedItems.length === 0) return null;

  return (
    <div className="mt-2">
      <div className="flex items-center justify-between mb-2">
        <span className="text-[10px] uppercase tracking-wider text-ink-500 font-semibold">Diferencas</span>
        <div className="flex rounded-md border border-ink-200 overflow-hidden text-[10px]">
          <button
            onClick={() => setMode('side-by-side')}
            className={`px-2 py-1 font-semibold transition-colors ${mode === 'side-by-side' ? 'bg-accent text-ink-950' : 'bg-white text-ink-500'}`}
          >
            Lado a lado
          </button>
          <button
            onClick={() => setMode('inline')}
            className={`px-2 py-1 font-semibold transition-colors ${mode === 'inline' ? 'bg-accent text-ink-950' : 'bg-white text-ink-500'}`}
          >
            Em linha
          </button>
        </div>
      </div>

      {mode === 'side-by-side' ? (
        <div className="border border-ink-200 rounded-lg overflow-hidden">
          <div className="px-3 py-1.5 bg-ink-50 border-b border-ink-200 grid grid-cols-2 gap-4">
            <span className="text-[10px] font-semibold text-[var(--danger)] uppercase tracking-wider">Antes</span>
            <span className="text-[10px] font-semibold text-green-700 uppercase tracking-wider">Depois</span>
          </div>
          <div className="divide-y divide-ink-200">
            {changedItems.map(c => (
              <div key={c.key} className="grid grid-cols-2 gap-0">
                <div className="px-3 py-2 bg-red-500/[0.04] text-xs font-mono border-r border-ink-100">
                  <span className="text-ink-400">{c.key}: </span>
                  <pre className="inline text-[var(--danger)] whitespace-pre-wrap">{c.old}</pre>
                </div>
                <div className="px-3 py-2 bg-green-500/[0.04] text-xs font-mono">
                  <span className="text-ink-400">{c.key}: </span>
                  <pre className="inline text-green-700 whitespace-pre-wrap">{c.new_}</pre>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="border border-ink-200 rounded-lg divide-y divide-ink-200">
          {changedItems.map(c => (
            <div key={c.key} className="px-3 py-2 space-y-1">
              <span className="text-[10px] font-semibold text-ink-500 uppercase">{c.key}</span>
              <div className="text-xs font-mono bg-red-500/[0.06] rounded px-2 py-1">
                <span className="text-[var(--danger)]">- {c.old}</span>
              </div>
              <div className="text-xs font-mono bg-green-500/[0.06] rounded px-2 py-1">
                <span className="text-green-700">+ {c.new_}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function AuditTimeline({ entries }: { entries: AuditEntry[] }) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  function toggleExpand(id: string) {
    setExpandedId(expandedId === id ? null : id);
  }

  async function copyDetails(text: string, id: string) {
    await navigator.clipboard.writeText(text);
    setCopied(id);
    setTimeout(() => setCopied(null), 2000);
  }

  if (entries.length === 0) {
    return (
      <div className="py-16 text-center">
        <div className="w-12 h-12 mx-auto mb-3 rounded-full bg-ink-100 flex items-center justify-center">
          <User className="h-6 w-6 text-ink-400" />
        </div>
        <p className="text-sm text-ink-500">Nenhum registro na timeline</p>
      </div>
    );
  }

  return (
    <div className="relative pl-8">
      {/* Vertical line */}
      <div className="absolute left-[15px] top-0 bottom-0 w-px bg-ink-200" />

      <div className="space-y-0">
        {entries.map((entry, idx) => {
          const isExpanded = expandedId === entry.id;
          const ActionIcon = getActionIcon(entry.action);
          const actionColor = getActionColor(entry.action);
          const time = new Date(entry.created_at);

          return (
            <div key={entry.id} className="relative pb-6 last:pb-0">
              {/* Timeline dot */}
              <div className={`absolute left-[-22px] top-1.5 w-3 h-3 rounded-full border-2 border-white ${actionColor} shadow-sm ring-2 ring-white`}>
                <span className="absolute inset-0 rounded-full animate-progressPulse opacity-50" style={{ background: 'currentColor' }} />
              </div>

              <button
                onClick={() => toggleExpand(entry.id)}
                className="w-full text-left card-admin p-4 hover:shadow-md transition-shadow"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`shrink-0 w-8 h-8 rounded-full flex items-center justify-center border ${actionColor}`}>
                      <ActionIcon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold truncate">{entry.user_name}</p>
                      <p className="text-xs text-ink-500">
                        <span className="font-medium capitalize">{entry.entity_type}</span>
                        {' '}&middot;{' '}
                        <span className="font-mono text-[10px]">{entry.action}</span>
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-xs text-ink-500">
                      {time.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                    </p>
                    <p className="text-[10px] text-ink-400">
                      {time.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })}
                    </p>
                  </div>
                </div>

                {/* Expand indicator */}
                <div className="flex items-center gap-1 mt-2 text-[10px] text-ink-400">
                  {isExpanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                  {isExpanded ? 'Recolher detalhes' : 'Ver detalhes'}
                </div>

                {/* Expanded detail */}
                {isExpanded && (
                  <div className="mt-3 pt-3 border-t border-ink-200 space-y-3" onClick={(e) => e.stopPropagation()}>
                    <div className="flex flex-wrap gap-x-6 gap-y-1 text-xs">
                      <div>
                        <span className="text-ink-400">Email: </span>
                        <span className="font-medium">{entry.user_email}</span>
                      </div>
                      <div>
                        <span className="text-ink-400">IP: </span>
                        <code className="font-mono text-ink-500">{entry.ip_address}</code>
                      </div>
                      <div>
                        <span className="text-ink-400">Entidade: </span>
                        <code className="font-mono text-ink-950 bg-ink-50 px-1.5 py-0.5 rounded">{entry.entity_id}</code>
                      </div>
                    </div>

                    {/* JSON details with syntax highlight */}
                    {(entry.details || entry.description) && (
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-[10px] uppercase tracking-wider text-ink-500 font-semibold">Dados</span>
                          <button
                            onClick={(e) => { e.stopPropagation(); copyDetails(formatDetails(entry.details || entry.description), entry.id); }}
                            className="flex items-center gap-1 text-xs text-green-700 hover:underline"
                          >
                            {copied === entry.id ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                            {copied === entry.id ? 'Copiado!' : 'Copiar'}
                          </button>
                        </div>
                        <pre className="text-[11px] font-mono text-ink-600 bg-ink-50 p-3 rounded-lg border border-ink-200 overflow-x-auto max-h-60 whitespace-pre">
                          {formatDetails(entry.details || entry.description)}
                        </pre>
                      </div>
                    )}

                    {/* Diff viewer */}
                    {entry.details && <DiffViewer details={entry.details as Record<string, unknown>} />}
                  </div>
                )}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
