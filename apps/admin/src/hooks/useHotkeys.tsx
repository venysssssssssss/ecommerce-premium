'use client';

import { useEffect, useCallback, createContext, useContext, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';

// ── Types ──────────────────────────────────────────────────────
export interface HotkeyBinding {
  keys: string;
  label: string;
  description: string;
  handler: () => void;
  global?: boolean;
}

interface HotkeysContextValue {
  bindings: HotkeyBinding[];
  registerBinding: (binding: HotkeyBinding) => void;
  unregisterBinding: (keys: string) => void;
  showHelp: boolean;
  setShowHelp: (v: boolean) => void;
}

const HotkeysContext = createContext<HotkeysContextValue | null>(null);

// ── Provider ───────────────────────────────────────────────────
export function HotkeysProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [bindings, setBindings] = useState<HotkeyBinding[]>([]);
  const [showHelp, setShowHelp] = useState(false);
  const [pendingKey, setPendingKey] = useState<string | null>(null);

  const registerBinding = useCallback((binding: HotkeyBinding) => {
    setBindings((prev) => {
      const exists = prev.find((b) => b.keys === binding.keys);
      if (exists) return prev.map((b) => (b.keys === binding.keys ? binding : b));
      return [...prev, binding];
    });
  }, []);

  const unregisterBinding = useCallback((keys: string) => {
    setBindings((prev) => prev.filter((b) => b.keys !== keys));
  }, []);

  // ── Navigation shortcuts ─────────────────────────────────────
  const navigationShortcuts: Record<string, string> = {
    'g+d': '/',
    'g+p': '/produtos',
    'g+o': '/pedidos',
    'g+c': '/clientes',
    'g+e': '/estoque',
    'g+s': '/configuracoes',
    'g+r': '/reviews',
    'g+a': '/auditoria',
    'g+u': '/usuarios',
  };

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement;
      const isInput = target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable;

      // Cmd+K or Ctrl+K for command palette (always active)
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        // Dispatch custom event for command palette
        window.dispatchEvent(new CustomEvent('toggle-command-palette'));
        return;
      }

      // ? for help
      if (e.key === '?' && !isInput && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        setShowHelp((v) => !v);
        return;
      }

      // Escape closes help
      if (e.key === 'Escape') {
        if (showHelp) {
          setShowHelp(false);
          return;
        }
        setPendingKey(null);
        return;
      }

      // Skip all other shortcuts when in input fields
      if (isInput) return;

      // / for focus search
      if (e.key === '/' && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        const searchInput = document.querySelector<HTMLInputElement>('[data-search-input]');
        searchInput?.focus();
        return;
      }

      // Two-key combos (g+key)
      if (pendingKey === 'g') {
        const combo = `g+${e.key}`;
        const path = navigationShortcuts[combo];
        if (path) {
          e.preventDefault();
          router.push(path);
        }
        setPendingKey(null);
        return;
      }

      if (e.key === 'g') {
        setPendingKey('g');
        // Reset after 1s
        setTimeout(() => setPendingKey(null), 1000);
        return;
      }

      // Check custom bindings
      for (const binding of bindings) {
        if (binding.keys === e.key || (binding.global && (e.metaKey || e.ctrlKey) && binding.keys === `cmd+${e.key}`)) {
          e.preventDefault();
          binding.handler();
          return;
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [pendingKey, showHelp, bindings, router]);

  return (
    <HotkeysContext.Provider value={{ bindings, registerBinding, unregisterBinding, showHelp, setShowHelp }}>
      {children}
      {showHelp && <HotkeysHelp onClose={() => setShowHelp(false)} shortcuts={navigationShortcuts} />}
    </HotkeysContext.Provider>
  );
}

// ── Hook ───────────────────────────────────────────────────────
export function useHotkeys() {
  const ctx = useContext(HotkeysContext);
  if (!ctx) throw new Error('useHotkeys must be used within HotkeysProvider');
  return ctx;
}

// ── Help Modal ─────────────────────────────────────────────────
function HotkeysHelp({ onClose, shortcuts }: { onClose: () => void; shortcuts: Record<string, string> }) {
  const navLabels: Record<string, string> = {
    '/': 'Dashboard',
    '/produtos': 'Produtos',
    '/pedidos': 'Pedidos',
    '/clientes': 'Clientes',
    '/estoque': 'Estoque',
    '/configuracoes': 'Configurações',
    '/reviews': 'Reviews',
    '/auditoria': 'Auditoria',
    '/usuarios': 'Usuários',
  };

  return (
    <div
      className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[100] p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Atalhos de teclado"
    >
      <div
        className="card-admin w-full max-w-lg p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-bold">Atalhos de Teclado</h2>
          <kbd className="text-xs bg-surface px-2 py-1 rounded text-premium-muted border border-border">
            ESC para fechar
          </kbd>
        </div>

        <div className="space-y-4">
          <div>
            <h3 className="text-xs font-medium text-premium-muted uppercase mb-2">Global</h3>
            <div className="space-y-1.5">
              <ShortcutRow keys="⌘K" label="Abrir Command Palette" />
              <ShortcutRow keys="/" label="Focar busca" />
              <ShortcutRow keys="?" label="Mostrar/ocultar atalhos" />
            </div>
          </div>

          <div>
            <h3 className="text-xs font-medium text-premium-muted uppercase mb-2">Navegação (g + tecla)</h3>
            <div className="space-y-1.5">
              {Object.entries(shortcuts).map(([key, path]) => (
                <ShortcutRow
                  key={key}
                  keys={key.replace('+', ' → ')}
                  label={navLabels[path] || path}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function ShortcutRow({ keys, label }: { keys: string; label: string }) {
  return (
    <div className="flex items-center justify-between text-sm">
      <span className="text-premium-muted">{label}</span>
      <kbd className="text-xs bg-surface px-2 py-0.5 rounded font-mono text-premium-muted border border-border">
        {keys}
      </kbd>
    </div>
  );
}
