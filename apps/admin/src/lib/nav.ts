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
  Gem,
  UserCircle,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { Permission } from '@/lib/rbac';
import { can } from '@/lib/rbac';

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  permission: Permission;
  shortcut?: string;
  planFeature?: string;
  planReason?: string;
}

export const ALL_NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', href: '/', icon: LayoutDashboard, permission: 'dashboard', shortcut: 'g d' },
  { label: 'Perfil', href: '/perfil', icon: UserCircle, permission: 'dashboard' },
  { label: 'Plano', href: '/plano', icon: Gem, permission: 'manage_settings' },
  { label: 'Produtos', href: '/produtos', icon: Package, permission: 'manage_products', shortcut: 'g p' },
  { label: 'Categorias', href: '/categorias', icon: FolderTree, permission: 'manage_products' },
  { label: 'Marcas', href: '/marcas', icon: Tag, permission: 'manage_products' },
  { label: 'Estoque', href: '/estoque', icon: Warehouse, permission: 'manage_inventory', shortcut: 'g e' },
  { label: 'Pedidos', href: '/pedidos', icon: ShoppingBag, permission: 'manage_orders', shortcut: 'g o' },
  { label: 'Carrinhos abandonados', href: '/carrinhos/abandonados', icon: ShoppingCart, permission: 'manage_orders' },
  { label: 'Promoções', href: '/promocoes', icon: Ticket, permission: 'manage_promotions', planFeature: 'coupons', planReason: 'Promoções e cupons não estão incluídos no plano atual.' },
  { label: 'Cupons', href: '/cupons', icon: Tag, permission: 'manage_promotions', planFeature: 'coupons', planReason: 'Cupons não estão incluídos no plano atual.' },
  { label: 'Clientes', href: '/clientes', icon: Users, permission: 'manage_customers', shortcut: 'g c' },
  { label: 'Reviews', href: '/reviews', icon: Star, permission: 'manage_reviews', shortcut: 'g r' },
  { label: 'Relatórios', href: '/relatorios', icon: BarChart3, permission: 'manage_settings', planFeature: 'data_basic', planReason: 'Relatórios não estão incluídos no plano atual.' },
  { label: 'Integrações', href: '/integracoes', icon: Plug, permission: 'manage_settings', planFeature: 'api', planReason: 'Integrações por API e webhooks não estão incluídas no plano atual.' },
  { label: 'Notificações', href: '/notificacoes', icon: Bell, permission: 'manage_settings' },
  { label: 'Mensagens', href: '/mensagens', icon: MessageCircle, permission: 'manage_settings' },
  { label: 'Configurações', href: '/configuracoes', icon: Settings, permission: 'manage_settings', shortcut: 'g s' },
  { label: 'Aparência', href: '/configuracoes/aparencia', icon: Palette, permission: 'manage_settings', planFeature: 'multi_brand', planReason: 'Personalização avançada de aparência não está incluída no plano atual.' },
  { label: 'Auditoria', href: '/auditoria', icon: FileText, permission: 'manage_audit', shortcut: 'g a' },
  { label: 'Usuários', href: '/usuarios', icon: Users, permission: 'manage_users', shortcut: 'g u' },
  { label: 'Permissões', href: '/usuarios/permissoes', icon: Shield, permission: 'manage_users' },
];

export function getNavItemsForRole(role: string | undefined | null): NavItem[] {
  return ALL_NAV_ITEMS.filter((item) => can(role, item.permission));
}

export function featureEnabled(value: unknown): boolean {
  if (value === true) return true;
  if (typeof value === 'number') return value !== 0;
  if (typeof value === 'string') return value.length > 0 && value.toLowerCase() !== 'false';
  return false;
}

export function canUsePlanFeature(
  features: Record<string, unknown> | undefined,
  flag: string | undefined,
): boolean {
  if (!flag) return true;
  return featureEnabled(features?.[flag]);
}

export function getPlanGateForPath(
  pathname: string,
  features: Record<string, unknown> | undefined,
): NavItem | null {
  const sorted = ALL_NAV_ITEMS
    .filter((item) => item.planFeature)
    .sort((a, b) => b.href.length - a.href.length);

  for (const item of sorted) {
    const matches = pathname === item.href || (item.href !== '/' && pathname.startsWith(item.href + '/'));
    if (matches && !canUsePlanFeature(features, item.planFeature)) {
      return item;
    }
  }
  return null;
}
