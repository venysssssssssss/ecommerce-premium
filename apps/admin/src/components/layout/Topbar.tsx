'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CalendarDays, Sun, Moon } from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useTheme } from '@fastshopping/ui';
import { NotificationBell } from './NotificationBell';
import { StoreSwitcher } from './StoreSwitcher';
import { TenantBadge } from './TenantBadge';
import { HelpMenu } from './HelpMenu';

interface TenantData {
  subscription_status: string;
  subscription_ends_at?: string | null;
}

const PAGE_TITLES: Record<string, string> = {
  '/': 'Dashboard',
  '/perfil': 'Perfil',
  '/plano': 'Plano',
  '/produtos': 'Produtos',
  '/pedidos': 'Pedidos',
  '/clientes': 'Clientes',
  '/reviews': 'Reviews',
  '/categorias': 'Categorias',
  '/marcas': 'Marcas',
  '/configuracoes': 'Configurações',
  '/assinatura': 'Assinatura',
  '/configuracoes/aparencia': 'Aparência',
  '/cupons': 'Cupons',
  '/estoque': 'Estoque',
  '/promocoes': 'Promoções',
  '/relatorios': 'Relatórios',
  '/auditoria': 'Auditoria',
  '/integracoes': 'Integrações',
  '/mensagens': 'Mensagens',
  '/notificacoes': 'Notificações',
  '/usuarios': 'Usuários',
  '/usuarios/permissoes': 'Permissões',
  '/onboarding': 'Onboarding',
  '/carrinhos/abandonados': 'Carrinhos abandonados',
  '/403': 'Acesso restrito',
};

function getPageTitle(pathname: string): string {
  if (PAGE_TITLES[pathname]) return PAGE_TITLES[pathname];
  if (pathname.startsWith('/produtos/novo')) return 'Novo produto';
  if (pathname.startsWith('/produtos/importar')) return 'Importar produtos';
  if (pathname.startsWith('/produtos/')) return 'Editar produto';
  if (pathname.startsWith('/pedidos/novo')) return 'Novo pedido';
  if (pathname.startsWith('/pedidos/print')) return 'Impressão de pedido';
  if (pathname.startsWith('/clientes/')) return 'Detalhe do cliente';
  if (pathname.startsWith('/login/')) return 'Acesso';
  return 'FastShopping Admin';
}

function getTrialLabel(tenant?: TenantData): { label: string; urgent: boolean } | null {
  if (tenant?.subscription_status !== 'trialing') return null;
  if (!tenant.subscription_ends_at) return { label: 'Trial ativo', urgent: false };

  const endsAt = new Date(tenant.subscription_ends_at).getTime();
  if (Number.isNaN(endsAt)) return { label: 'Trial ativo', urgent: false };

  const diffDays = Math.max(0, Math.ceil((endsAt - Date.now()) / 86_400_000));
  return {
    label: `${diffDays} ${diffDays === 1 ? 'dia' : 'dias'} de trial`,
    urgent: diffDays <= 3,
  };
}

function ThemeToggle() {
  const { theme, toggleTheme, mounted } = useTheme();
  if (!mounted) return <div className="h-9 w-9" />;
  return (
    <button
      type="button"
      onClick={toggleTheme}
      className="flex h-9 w-9 items-center justify-center rounded-full text-ink-500 hover:bg-ink-100 hover:text-ink-950 transition-colors"
      aria-label="Alternar tema"
      title="Alternar tema"
    >
      {theme === 'dark' ? (
        <Sun className="h-4 w-4" strokeWidth={2} />
      ) : (
        <Moon className="h-4 w-4" strokeWidth={2} />
      )}
    </button>
  );
}

export function Topbar() {
  const pathname = usePathname();
  const { user } = useAuth();
  const title = useMemo(() => getPageTitle(pathname), [pathname]);

  const { data } = useQuery({
    queryKey: ['tenant'],
    queryFn: () => api.get<{ data: TenantData }>('/admin/tenant'),
    staleTime: 60_000,
    retry: 1,
  });

  const trial = getTrialLabel(data?.data);
  const initials = (user?.name || user?.email || 'FS')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('') || 'FS';

  return (
    <header className="admin-surface sticky top-0 z-40 border-b border-[var(--border)] backdrop-blur">
      <div className="flex h-16 items-center justify-between gap-3 px-4 pl-16 lg:px-6 lg:pl-6">
        <div className="min-w-0">
          <p className="eyebrow hidden sm:block">Admin FastShopping</p>
          <h1 className="truncate font-display text-[22px] font-bold tracking-[-0.03em] text-[var(--text)]">
            {title}
          </h1>
        </div>

        <div className="flex items-center gap-2">
          {trial && (
            <Link
              href="/assinatura"
              className={`hidden items-center gap-1.5 rounded-pill border px-3 py-1.5 text-xs font-semibold sm:inline-flex ${
                trial.urgent
                  ? 'border-[var(--danger)]/25 bg-[var(--danger-tint)] text-[var(--danger)]'
                  : 'border-green-200 bg-green-50 text-green-700'
              }`}
            >
              <CalendarDays className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
              {trial.label}
            </Link>
          )}
          <div className="hidden lg:block">
            <StoreSwitcher compact />
          </div>
          <TenantBadge />
          <ThemeToggle />
          <HelpMenu placement="down" />
          <NotificationBell />
          <Link
            href="/perfil"
            className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-ink-950 text-xs font-bold text-white shadow-sm transition-opacity hover:opacity-80"
            aria-label={user?.name ? `Usuário ${user.name}` : 'Usuário'}
            title={user?.name || user?.email || 'Usuário'}
          >
            {user?.avatar_url ? (
              <img src={user.avatar_url} alt="" className="h-full w-full object-cover" />
            ) : (
              initials
            )}
          </Link>
        </div>
      </div>
    </header>
  );
}
