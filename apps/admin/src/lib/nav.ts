import {
  LayoutDashboard,
  Package,
  FolderTree,
  Tag,
  Warehouse,
  ShoppingBag,
  ShoppingCart,
  Users,
  Settings,
  Star,
  FileText,
  Ticket,
  Shield,
  Bell,
  MessageCircle,
  BarChart3,
  Plug,
  Palette,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { Permission } from '@/lib/rbac';
import { can } from '@/lib/rbac';

export type NavGroup = 'overview' | 'catalog' | 'sales' | 'marketing' | 'analytics' | 'system';

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  permission: Permission;
  group: NavGroup;
  shortcut?: string;
}

/** Group order + section labels rendered as eyebrows in the sidebar. */
export const NAV_GROUPS: { key: NavGroup; label: string }[] = [
  { key: 'overview', label: 'Visão geral' },
  { key: 'catalog', label: 'Catálogo' },
  { key: 'sales', label: 'Vendas' },
  { key: 'marketing', label: 'Marketing' },
  { key: 'analytics', label: 'Análise' },
  { key: 'system', label: 'Sistema' },
];

export const ALL_NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', href: '/', icon: LayoutDashboard, permission: 'dashboard', group: 'overview', shortcut: 'g d' },
  { label: 'Produtos', href: '/produtos', icon: Package, permission: 'manage_products', group: 'catalog', shortcut: 'g p' },
  { label: 'Categorias', href: '/categorias', icon: FolderTree, permission: 'manage_products', group: 'catalog' },
  { label: 'Marcas', href: '/marcas', icon: Tag, permission: 'manage_products', group: 'catalog' },
  { label: 'Estoque', href: '/estoque', icon: Warehouse, permission: 'manage_inventory', group: 'catalog', shortcut: 'g e' },
  { label: 'Pedidos', href: '/pedidos', icon: ShoppingBag, permission: 'manage_orders', group: 'sales', shortcut: 'g o' },
  { label: 'Carrinhos abandonados', href: '/carrinhos/abandonados', icon: ShoppingCart, permission: 'manage_orders', group: 'sales' },
  { label: 'Clientes', href: '/clientes', icon: Users, permission: 'manage_customers', group: 'sales', shortcut: 'g c' },
  { label: 'Promoções', href: '/promocoes', icon: Ticket, permission: 'manage_promotions', group: 'marketing' },
  { label: 'Cupons', href: '/cupons', icon: Tag, permission: 'manage_promotions', group: 'marketing' },
  { label: 'Reviews', href: '/reviews', icon: Star, permission: 'manage_reviews', group: 'marketing', shortcut: 'g r' },
  { label: 'Relatórios', href: '/relatorios', icon: BarChart3, permission: 'manage_settings', group: 'analytics' },
  { label: 'Auditoria', href: '/auditoria', icon: FileText, permission: 'manage_audit', group: 'analytics', shortcut: 'g a' },
  { label: 'Integrações', href: '/integracoes', icon: Plug, permission: 'manage_settings', group: 'system' },
  { label: 'Notificações', href: '/notificacoes', icon: Bell, permission: 'manage_settings', group: 'system' },
  { label: 'Mensagens', href: '/mensagens', icon: MessageCircle, permission: 'manage_settings', group: 'system' },
  { label: 'Configurações', href: '/configuracoes', icon: Settings, permission: 'manage_settings', group: 'system', shortcut: 'g s' },
  { label: 'Aparência', href: '/configuracoes/aparencia', icon: Palette, permission: 'manage_settings', group: 'system' },
  { label: 'Usuários', href: '/usuarios', icon: Users, permission: 'manage_users', group: 'system', shortcut: 'g u' },
  { label: 'Permissões', href: '/usuarios/permissoes', icon: Shield, permission: 'manage_users', group: 'system' },
];

export function getNavItemsForRole(role: string | undefined | null): NavItem[] {
  return ALL_NAV_ITEMS.filter((item) => can(role, item.permission));
}

export interface NavSection {
  key: NavGroup;
  label: string;
  items: NavItem[];
}

/** Split a flat (role-filtered) nav list into ordered, non-empty sections. */
export function groupNavItems(items: NavItem[]): NavSection[] {
  return NAV_GROUPS.map(({ key, label }) => ({
    key,
    label,
    items: items.filter((item) => item.group === key),
  })).filter((section) => section.items.length > 0);
}
