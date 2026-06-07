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

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  permission: Permission;
  shortcut?: string;
}

export const ALL_NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', href: '/', icon: LayoutDashboard, permission: 'dashboard', shortcut: 'g d' },
  { label: 'Produtos', href: '/produtos', icon: Package, permission: 'manage_products', shortcut: 'g p' },
  { label: 'Categorias', href: '/categorias', icon: FolderTree, permission: 'manage_products' },
  { label: 'Marcas', href: '/marcas', icon: Tag, permission: 'manage_products' },
  { label: 'Estoque', href: '/estoque', icon: Warehouse, permission: 'manage_inventory', shortcut: 'g e' },
  { label: 'Pedidos', href: '/pedidos', icon: ShoppingBag, permission: 'manage_orders', shortcut: 'g o' },
  { label: 'Carrinhos abandonados', href: '/carrinhos/abandonados', icon: ShoppingCart, permission: 'manage_orders' },
  { label: 'Promoções', href: '/promocoes', icon: Ticket, permission: 'manage_promotions' },
  { label: 'Cupons', href: '/cupons', icon: Tag, permission: 'manage_promotions' },
  { label: 'Clientes', href: '/clientes', icon: Users, permission: 'manage_customers', shortcut: 'g c' },
  { label: 'Reviews', href: '/reviews', icon: Star, permission: 'manage_reviews', shortcut: 'g r' },
  { label: 'Relatórios', href: '/relatorios', icon: BarChart3, permission: 'manage_settings' },
  { label: 'Integrações', href: '/integracoes', icon: Plug, permission: 'manage_settings' },
  { label: 'Notificações', href: '/notificacoes', icon: Bell, permission: 'manage_settings' },
  { label: 'Mensagens', href: '/mensagens', icon: MessageCircle, permission: 'manage_settings' },
  { label: 'Configurações', href: '/configuracoes', icon: Settings, permission: 'manage_settings', shortcut: 'g s' },
  { label: 'Aparência', href: '/configuracoes/aparencia', icon: Palette, permission: 'manage_settings' },
  { label: 'Auditoria', href: '/auditoria', icon: FileText, permission: 'manage_audit', shortcut: 'g a' },
  { label: 'Usuários', href: '/usuarios', icon: Users, permission: 'manage_users', shortcut: 'g u' },
  { label: 'Permissões', href: '/usuarios/permissoes', icon: Shield, permission: 'manage_users' },
];

export function getNavItemsForRole(role: string | undefined | null): NavItem[] {
  return ALL_NAV_ITEMS.filter((item) => can(role, item.permission));
}
