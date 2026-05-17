'use client';

import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth';
import { canAccessRoute } from '@/lib/rbac';
import {
  Search, LayoutDashboard, Package, FolderTree, Tag, Warehouse,
  ShoppingBag, Users, Settings, Star, FileText, Ticket, Shield,
  Bell, BarChart3, Plug, ArrowRight, Command,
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

// ── Component ──────────────────────────────────────────────────
export function CommandPalette() {
  const router = useRouter();
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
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

  const navigate = useCallback((path: string) => {
    setOpen(false);
    router.push(path);
  }, [router]);

  // ── All items ──────────────────────────────────────────────
  const items: PaletteItem[] = useMemo(() => {
    const all: PaletteItem[] = [
    // Navigation
    { id: 'nav-dashboard', label: 'Dashboard', description: 'Visão geral da loja', icon: <LayoutDashboard className="h-4 w-4" />, action: () => navigate('/'), path: '/', section: 'Navegação', keywords: ['home', 'inicio', 'kpi'] },
    { id: 'nav-products', label: 'Produtos', description: 'Gerenciar catálogo', icon: <Package className="h-4 w-4" />, action: () => navigate('/produtos'), path: '/produtos', section: 'Navegação', keywords: ['catalogo', 'itens'] },
    { id: 'nav-products-new', label: 'Novo Produto', description: 'Criar novo produto', icon: <Package className="h-4 w-4" />, action: () => navigate('/produtos/novo'), path: '/produtos/novo', section: 'Ações', keywords: ['criar', 'adicionar', 'produto'] },
    { id: 'nav-categories', label: 'Categorias', description: 'Árvore de categorias', icon: <FolderTree className="h-4 w-4" />, action: () => navigate('/categorias'), section: 'Navegação', keywords: ['arvore', 'organizar'] },
    { id: 'nav-brands', label: 'Marcas', description: 'Gerenciar marcas', icon: <Tag className="h-4 w-4" />, action: () => navigate('/marcas'), section: 'Navegação', keywords: ['fabricantes'] },
    { id: 'nav-inventory', label: 'Estoque', description: 'Controle de inventário', icon: <Warehouse className="h-4 w-4" />, action: () => navigate('/estoque'), section: 'Navegação', keywords: ['inventario', 'quantidade'] },
    { id: 'nav-orders', label: 'Pedidos', description: 'Kanban e lista de pedidos', icon: <ShoppingBag className="h-4 w-4" />, action: () => navigate('/pedidos'), section: 'Navegação', keywords: ['vendas', 'kanban'] },
    { id: 'nav-promotions', label: 'Promoções', description: 'Campanhas de desconto', icon: <Ticket className="h-4 w-4" />, action: () => navigate('/promocoes'), section: 'Navegação', keywords: ['descontos', 'campanha'] },
    { id: 'nav-coupons', label: 'Cupons', description: 'Gerenciar cupons', icon: <Tag className="h-4 w-4" />, action: () => navigate('/cupons'), section: 'Navegação', keywords: ['voucher', 'codigo'] },
    { id: 'nav-customers', label: 'Clientes', description: 'Base de clientes', icon: <Users className="h-4 w-4" />, action: () => navigate('/clientes'), section: 'Navegação', keywords: ['usuarios', 'compradores'] },
    { id: 'nav-reviews', label: 'Reviews', description: 'Avaliações de produtos', icon: <Star className="h-4 w-4" />, action: () => navigate('/reviews'), section: 'Navegação', keywords: ['avaliacoes', 'estrelas'] },
    { id: 'nav-reports', label: 'Relatórios', description: 'Métricas e análises', icon: <BarChart3 className="h-4 w-4" />, action: () => navigate('/relatorios'), section: 'Navegação', keywords: ['metricas', 'analytics'] },
    { id: 'nav-integrations', label: 'Integrações', description: 'APIs e serviços', icon: <Plug className="h-4 w-4" />, action: () => navigate('/integracoes'), section: 'Navegação', keywords: ['api', 'webhook'] },
    { id: 'nav-notifications', label: 'Notificações', description: 'Alertas e mensagens', icon: <Bell className="h-4 w-4" />, action: () => navigate('/notificacoes'), section: 'Navegação', keywords: ['alertas'] },
    { id: 'nav-settings', label: 'Configurações', description: 'Ajustes da loja', icon: <Settings className="h-4 w-4" />, action: () => navigate('/configuracoes'), section: 'Navegação', keywords: ['ajustes', 'preferencias'] },
    { id: 'nav-audit', label: 'Auditoria', description: 'Logs de atividade', icon: <FileText className="h-4 w-4" />, action: () => navigate('/auditoria'), section: 'Navegação', keywords: ['logs', 'atividade', 'historico'] },
    { id: 'nav-users', label: 'Usuários', description: 'Gerenciar equipe', icon: <Users className="h-4 w-4" />, action: () => navigate('/usuarios'), section: 'Navegação', keywords: ['equipe', 'admin'] },
    { id: 'nav-permissions', label: 'Permissões', description: 'RBAC e roles', icon: <Shield className="h-4 w-4" />, action: () => navigate('/usuarios/permissoes'), path: '/usuarios/permissoes', section: 'Navegação', keywords: ['roles', 'rbac', 'acesso'] },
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
      className="fixed inset-0 z-[200] flex items-start justify-center pt-[15vh]"
      onClick={() => setOpen(false)}
      role="dialog"
      aria-modal="true"
      aria-label="Command Palette"
    >
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />

      {/* Palette */}
      <div
        className="relative w-full max-w-xl bg-[#1A1A1A] border border-[#2E2E2E] rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        style={{ animation: 'paletteIn 0.15s ease-out' }}
      >
        {/* Search */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-[#2E2E2E]">
          <Search className="h-5 w-5 text-[#707070] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => { setQuery(e.target.value); setActiveIndex(0); }}
            onKeyDown={handleKeyDown}
            placeholder="Buscar páginas, ações…"
            className="flex-1 bg-transparent text-[#F5F5F5] placeholder-[#707070] text-sm outline-none"
            aria-label="Buscar no command palette"
            data-search-input
          />
          <kbd className="text-[10px] bg-[#242424] px-1.5 py-0.5 rounded text-[#707070] border border-[#2E2E2E] font-mono">
            ESC
          </kbd>
        </div>

        {/* Results */}
        <div ref={listRef} className="max-h-72 overflow-y-auto py-2">
          {filtered.length === 0 ? (
            <div className="px-4 py-8 text-center text-sm text-[#707070]">
              Nenhum resultado para &ldquo;{query}&rdquo;
            </div>
          ) : (
            Object.entries(grouped).map(([section, sectionItems]) => (
              <div key={section}>
                <div className="px-4 py-1.5 text-[10px] font-medium text-[#707070] uppercase tracking-wider">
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
                          ? 'bg-[#C9A84C]/10 text-[#C9A84C]'
                          : 'text-[#A0A0A0] hover:text-[#F5F5F5]'
                      }`}
                    >
                      <span className={idx === activeIndex ? 'text-[#C9A84C]' : 'text-[#707070]'}>
                        {item.icon}
                      </span>
                      <div className="flex-1 min-w-0">
                        <span className="text-sm font-medium">{item.label}</span>
                        {item.description && (
                          <span className="ml-2 text-xs text-[#707070]">{item.description}</span>
                        )}
                      </div>
                      {idx === activeIndex && (
                        <ArrowRight className="h-3.5 w-3.5 text-[#C9A84C] shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-4 py-2 border-t border-[#2E2E2E] text-[10px] text-[#707070]">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1">
              <kbd className="bg-[#242424] px-1 py-0.5 rounded border border-[#2E2E2E] font-mono">↑↓</kbd>
              navegar
            </span>
            <span className="flex items-center gap-1">
              <kbd className="bg-[#242424] px-1 py-0.5 rounded border border-[#2E2E2E] font-mono">↵</kbd>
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
