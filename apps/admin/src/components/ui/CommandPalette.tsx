'use client';

import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth';
import { getPlanGateForPath } from '@/lib/nav';
import { canAccessRoute } from '@/lib/rbac';
import { usePlanAccess } from '@/hooks/usePlanAccess';
import {
  Search, LayoutDashboard, Package, FolderTree, Tag, Warehouse,
  ShoppingBag, Users, Settings, Star, FileText, Ticket, Shield,
  Bell, BarChart3, Plug, ArrowRight, Command, Clock, Gem, UserCircle,
} from 'lucide-react';

// ── Types ──────────────────────────────────────────────────────
interface PaletteItem {
  id: string;
  label: string;
  description?: string;
  icon: React.ReactNode;
  action: () => void;
  section: string;
  path?: string;
  keywords?: string[];
}

const RECENTS_KEY = 'fastshopping_command_palette_recents';
const MAX_RECENTS = 5;

function loadRecents(): string[] {
  try {
    const raw = localStorage.getItem(RECENTS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveRecents(ids: string[]) {
  try {
    localStorage.setItem(RECENTS_KEY, JSON.stringify(ids.slice(0, MAX_RECENTS)));
  } catch { /* ignore */ }
}

// ── Highlight match helper ─────────────────────────────────────
function highlightMatch(text: string, query: string): React.ReactNode {
  if (!query.trim()) return text;
  const q = query.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const normalized = text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const idx = normalized.indexOf(q);
  if (idx === -1) return text;

  const before = text.slice(0, idx);
  const match = text.slice(idx, idx + query.length);
  const after = text.slice(idx + query.length);

  return (
    <>
      {before}
      <span className="text-[var(--accent)] font-semibold">{match}</span>
      {after}
    </>
  );
}

// ── Icon per item type ─────────────────────────────────────────
function itemTypeIcon(id: string): React.ReactNode {
  if (id.startsWith('nav-')) return <LayoutDashboard className="h-3.5 w-3.5 text-[var(--ink-400)]" />;
  if (id.startsWith('action-')) return <ArrowRight className="h-3.5 w-3.5 text-[var(--ink-400)]" />;
  return null;
}

// ── Component ──────────────────────────────────────────────────
export function CommandPalette() {
  const router = useRouter();
  const { user } = useAuth();
  const { features, openPlanBlock } = usePlanAccess();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [recents, setRecents] = useState<string[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // Listen for toggle event from useHotkeys
  useEffect(() => {
    function handleToggle() {
      setOpen((v) => !v);
    }
    window.addEventListener('toggle-command-palette', handleToggle);
    return () => window.removeEventListener('toggle-command-palette', handleToggle);
  }, []);

  // Auto-focus input when opened
  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      setRecents(loadRecents());
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [open]);

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setOpen(false);
      }
    }
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [open]);

  const navigate = useCallback((path: string | undefined, id: string) => {
    if (path) {
      const gate = getPlanGateForPath(path, features);
      if (gate) {
        setOpen(false);
        openPlanBlock({ feature: gate.planFeature, label: gate.label, reason: gate.planReason });
        return;
      }
    }
    setOpen(false);
    const newRecents = [id, ...recents.filter((r) => r !== id)].slice(0, MAX_RECENTS);
    setRecents(newRecents);
    saveRecents(newRecents);
    if (path) router.push(path);
  }, [features, openPlanBlock, router, recents]);

  // ── All items ──────────────────────────────────────────────
  const items: PaletteItem[] = useMemo(() => {
    const all: PaletteItem[] = [
    // Navigation
    { id: 'nav-dashboard', label: 'Dashboard', description: 'Visão geral da loja', icon: <LayoutDashboard className="h-4 w-4" />, action: () => navigate('/', 'nav-dashboard'), path: '/', section: 'Navegação', keywords: ['home', 'inicio', 'kpi'] },
    { id: 'nav-perfil', label: 'Perfil', description: 'Minha conta e avatar', icon: <UserCircle className="h-4 w-4" />, action: () => navigate('/perfil', 'nav-perfil'), path: '/perfil', section: 'Navegação', keywords: ['conta', 'avatar', 'senha', 'profile'] },
    { id: 'nav-products', label: 'Produtos', description: 'Gerenciar catálogo', icon: <Package className="h-4 w-4" />, action: () => navigate('/produtos', 'nav-products'), path: '/produtos', section: 'Navegação', keywords: ['catalogo', 'itens'] },
    { id: 'nav-products-new', label: 'Novo Produto', description: 'Criar novo produto', icon: <Package className="h-4 w-4" />, action: () => navigate('/produtos/novo', 'nav-products-new'), path: '/produtos/novo', section: 'Ações', keywords: ['criar', 'adicionar', 'produto'] },
    { id: 'nav-categories', label: 'Categorias', description: 'Árvore de categorias', icon: <FolderTree className="h-4 w-4" />, action: () => navigate('/categorias', 'nav-categories'), path: '/categorias', section: 'Navegação', keywords: ['arvore', 'organizar'] },
    { id: 'nav-brands', label: 'Marcas', description: 'Gerenciar marcas', icon: <Tag className="h-4 w-4" />, action: () => navigate('/marcas', 'nav-brands'), path: '/marcas', section: 'Navegação', keywords: ['fabricantes'] },
    { id: 'nav-inventory', label: 'Estoque', description: 'Controle de inventário', icon: <Warehouse className="h-4 w-4" />, action: () => navigate('/estoque', 'nav-inventory'), path: '/estoque', section: 'Navegação', keywords: ['inventario', 'quantidade'] },
    { id: 'nav-orders', label: 'Pedidos', description: 'Kanban e lista de pedidos', icon: <ShoppingBag className="h-4 w-4" />, action: () => navigate('/pedidos', 'nav-orders'), path: '/pedidos', section: 'Navegação', keywords: ['vendas', 'kanban'] },
    { id: 'nav-promotions', label: 'Promoções', description: 'Campanhas de desconto', icon: <Ticket className="h-4 w-4" />, action: () => navigate('/promocoes', 'nav-promotions'), path: '/promocoes', section: 'Navegação', keywords: ['descontos', 'campanha'] },
    { id: 'nav-coupons', label: 'Cupons', description: 'Gerenciar cupons', icon: <Tag className="h-4 w-4" />, action: () => navigate('/cupons', 'nav-coupons'), path: '/cupons', section: 'Navegação', keywords: ['voucher', 'codigo'] },
    { id: 'nav-customers', label: 'Clientes', description: 'Base de clientes', icon: <Users className="h-4 w-4" />, action: () => navigate('/clientes', 'nav-customers'), path: '/clientes', section: 'Navegação', keywords: ['usuarios', 'compradores'] },
    { id: 'nav-reviews', label: 'Reviews', description: 'Avaliações de produtos', icon: <Star className="h-4 w-4" />, action: () => navigate('/reviews', 'nav-reviews'), path: '/reviews', section: 'Navegação', keywords: ['avaliacoes', 'estrelas'] },
    { id: 'nav-reports', label: 'Relatórios', description: 'Métricas e análises', icon: <BarChart3 className="h-4 w-4" />, action: () => navigate('/relatorios', 'nav-reports'), path: '/relatorios', section: 'Navegação', keywords: ['metricas', 'analytics'] },
    { id: 'nav-integrations', label: 'Integrações', description: 'APIs e serviços', icon: <Plug className="h-4 w-4" />, action: () => navigate('/integracoes', 'nav-integrations'), path: '/integracoes', section: 'Navegação', keywords: ['api', 'webhook'] },
    { id: 'nav-notifications', label: 'Notificações', description: 'Alertas e mensagens', icon: <Bell className="h-4 w-4" />, action: () => navigate('/notificacoes', 'nav-notifications'), path: '/notificacoes', section: 'Navegação', keywords: ['alertas'] },
    { id: 'nav-plano', label: 'Plano', description: 'Planos e assinatura', icon: <Gem className="h-4 w-4" />, action: () => navigate('/plano', 'nav-plano'), path: '/plano', section: 'Navegação', keywords: ['assinatura', 'planos', 'faturamento'] },
    { id: 'nav-settings', label: 'Configurações', description: 'Ajustes da loja', icon: <Settings className="h-4 w-4" />, action: () => navigate('/configuracoes', 'nav-settings'), path: '/configuracoes', section: 'Navegação', keywords: ['ajustes', 'preferencias'] },
    { id: 'nav-audit', label: 'Auditoria', description: 'Logs de atividade', icon: <FileText className="h-4 w-4" />, action: () => navigate('/auditoria', 'nav-audit'), path: '/auditoria', section: 'Navegação', keywords: ['logs', 'atividade', 'historico'] },
    { id: 'nav-users', label: 'Usuários', description: 'Gerenciar equipe', icon: <Users className="h-4 w-4" />, action: () => navigate('/usuarios', 'nav-users'), path: '/usuarios', section: 'Navegação', keywords: ['equipe', 'admin'] },
    { id: 'nav-permissions', label: 'Permissões', description: 'RBAC e roles', icon: <Shield className="h-4 w-4" />, action: () => navigate('/usuarios/permissoes', 'nav-permissions'), path: '/usuarios/permissoes', section: 'Navegação', keywords: ['roles', 'rbac', 'acesso'] },
  ];
    return all.filter(
      (item) => !item.path || canAccessRoute(user?.role, item.path),
    );
  }, [navigate, user?.role]);

  // ── Filtered items ─────────────────────────────────────────
  const filtered = useMemo(() => {
    if (!query.trim()) return items;
    const q = query.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    return items.filter((item) => {
      const label = item.label.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      const desc = (item.description || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      const keywords = (item.keywords || []).join(' ').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      return label.includes(q) || desc.includes(q) || keywords.includes(q);
    });
  }, [items, query]);

  // Group by section
  const grouped = useMemo(() => {
    const groups: Record<string, PaletteItem[]> = {};
    filtered.forEach((item) => {
      if (!groups[item.section]) groups[item.section] = [];
      groups[item.section].push(item);
    });
    return groups;
  }, [filtered]);

  // Recent items (only when no query)
  const recentItems = useMemo(() => {
    if (query.trim()) return [];
    return recents
      .map((id) => items.find((item) => item.id === id))
      .filter((item): item is PaletteItem => item != null);
  }, [recents, items, query]);

  // Keyboard navigation
  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((i) => Math.min(i + 1, filtered.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter' && filtered[activeIndex]) {
      e.preventDefault();
      filtered[activeIndex].action();
    }
  }

  // Scroll active item into view
  useEffect(() => {
    const activeEl = listRef.current?.querySelector(`[data-index="${activeIndex}"]`);
    activeEl?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex]);

  if (!open) return null;

  let flatIndex = -1;

  return (
    <div
      className="fixed inset-0 z-[200] flex items-start justify-center px-4 pt-[15vh]"
      onClick={() => setOpen(false)}
      role="dialog"
      aria-modal="true"
      aria-label="Command Palette"
    >
      {/* Backdrop */}
      <div className="absolute inset-0 bg-[var(--ink-950)]/28 backdrop-blur-sm" />

      {/* Palette */}
      <div
        data-testid="command-palette-panel"
        className="admin-surface relative mx-4 w-full max-w-[calc(100vw-2rem)] sm:max-w-xl border border-[var(--border)] rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        style={{ animation: 'paletteIn 0.15s ease-out' }}
      >
        {/* Search */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-[var(--border)]">
          <Search className="h-5 w-5 text-[var(--text-faint)] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => { setQuery(e.target.value); setActiveIndex(0); }}
            onKeyDown={handleKeyDown}
            placeholder="Buscar páginas, ações…"
            className="flex-1 bg-transparent text-[var(--text)] placeholder-[var(--text-faint)] text-sm outline-none"
            aria-label="Buscar no command palette"
            data-search-input
          />
          <kbd className="text-[10px] bg-[var(--ink-50)] px-1.5 py-0.5 rounded text-[var(--text-faint)] border border-[var(--border)] font-mono">
            ESC
          </kbd>
        </div>

        {/* Results */}
        <div ref={listRef} className="max-h-72 overflow-y-auto py-2">
          {/* Recent section */}
          {!query.trim() && recentItems.length > 0 && (
            <div>
              <div className="px-4 py-1.5 flex items-center gap-1.5 text-[10px] font-medium text-[var(--text-faint)] uppercase tracking-wider">
                <Clock className="h-3 w-3" />
                Recentes
              </div>
              {recentItems.map((item) => {
                flatIndex++;
                const idx = flatIndex;
                return (
                  <button
                    key={`recent-${item.id}`}
                    data-index={idx}
                    onClick={() => item.action()}
                    onMouseEnter={() => setActiveIndex(idx)}
                    className={`w-full flex items-center gap-3 px-4 py-2.5 text-left transition-colors ${
                      idx === activeIndex
                        ? 'bg-[var(--accent)]/10 text-[var(--accent)]'
                        : 'text-[var(--text-soft)] hover:text-[var(--text)]'
                    }`}
                  >
                    <span className={idx === activeIndex ? 'text-[var(--accent)]' : 'text-[var(--text-faint)]'}>
                      {item.icon}
                    </span>
                    <div className="flex-1 min-w-0">
                      <span className="text-sm font-medium">{item.label}</span>
                      {item.description && (
                        <span className="ml-2 text-xs text-[var(--text-faint)]">{item.description}</span>
                      )}
                    </div>
                    <span className="text-[10px] text-[var(--text-faint)]">{itemTypeIcon(item.id)}</span>
                  </button>
                );
              })}
            </div>
          )}

          {filtered.length === 0 ? (
            <div className="px-4 py-8 text-center text-sm text-[var(--text-faint)]">
              Nenhum resultado para &ldquo;{query}&rdquo;
            </div>
          ) : (
            Object.entries(grouped).map(([section, sectionItems]) => (
              <div key={section}>
                <div className="px-4 py-1.5 text-[10px] font-medium text-[var(--text-faint)] uppercase tracking-wider">
                  {section}
                </div>
                {sectionItems.map((item) => {
                  flatIndex++;
                  const idx = flatIndex;
                  return (
                    <button
                      key={item.id}
                      data-index={idx}
                      onClick={() => item.action()}
                      onMouseEnter={() => setActiveIndex(idx)}
                      className={`w-full flex items-center gap-3 px-4 py-2.5 text-left transition-colors ${
                        idx === activeIndex
                          ? 'bg-[var(--accent)]/10 text-[var(--accent)]'
                          : 'text-[var(--text-soft)] hover:text-[var(--text)]'
                      }`}
                    >
                      <span className={idx === activeIndex ? 'text-[var(--accent)]' : 'text-[var(--text-faint)]'}>
                        {item.icon}
                      </span>
                      <div className="flex-1 min-w-0">
                        <span className="text-sm font-medium">
                          {highlightMatch(item.label, query)}
                        </span>
                        {item.description && (
                          <span className="ml-2 text-xs text-[var(--text-faint)]">
                            {highlightMatch(item.description, query)}
                          </span>
                        )}
                      </div>
                      {idx === activeIndex && (
                        <ArrowRight className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-4 py-2 border-t border-[var(--border)] text-[10px] text-[var(--text-faint)]">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1">
              <kbd className="bg-[var(--ink-50)] px-1 py-0.5 rounded border border-[var(--border)] font-mono">↑↓</kbd>
              navegar
            </span>
            <span className="flex items-center gap-1">
              <kbd className="bg-[var(--ink-50)] px-1 py-0.5 rounded border border-[var(--border)] font-mono">↵</kbd>
              selecionar
            </span>
          </div>
          <span className="flex items-center gap-1">
            <Command className="h-3 w-3" />K para abrir
          </span>
        </div>
      </div>
    </div>
  );
}
