import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const src = (path: string) =>
  readFileSync(resolve(process.cwd(), path), 'utf8');

describe('admin responsive contracts', () => {
  it('keeps mobile spacing inside the content wrapper', () => {
    const wrapper = src('src/components/layout/AuthWrapper.tsx');
    const css = src('src/app/globals.css');

    expect(wrapper).toContain('data-testid="admin-content"');
    expect(wrapper).toContain('admin-content');
    expect(wrapper).toContain('min-w-0 overflow-x-hidden');
    expect(css).not.toContain('.flex.h-screen > main { padding:');
  });

  it('reserves the desktop sidebar for large screens', () => {
    const sidebar = src('src/components/layout/Sidebar.tsx');

    expect(sidebar).toContain('data-testid="desktop-sidebar"');
    expect(sidebar).toContain('hidden lg:flex');
  });

  it('bounds floating UI to the viewport', () => {
    const toast = src('src/components/ui/ToastContainer.tsx');
    const notifications = src('src/components/layout/NotificationBell.tsx');
    const palette = src('src/components/ui/CommandPalette.tsx');

    expect(toast).toContain('inset-x-4');
    expect(notifications).toContain('data-testid="notification-panel"');
    expect(notifications).toContain('max-w-[calc(100vw-2rem)]');
    expect(palette).toContain('data-testid="command-palette-panel"');
    expect(palette).toContain('max-w-[calc(100vw-2rem)]');
  });

  it('defines shared bounded dialog and semantic surface contracts', () => {
    const css = src('src/app/globals.css');

    expect(css).toContain('.admin-surface');
    expect(css).toContain('.admin-overlay');
    expect(css).toContain('.admin-dialog');
    expect(css).toContain('max-height: calc(100dvh - 2rem)');
    expect(css).toContain('background: var(--surface)');
  });

  it('keeps topbar status UI aligned and search inputs clear of icons', () => {
    const css = src('src/app/globals.css');
    const banner = src('src/components/layout/EmailVerificationBanner.tsx');
    const tenantBadge = src('src/components/layout/TenantBadge.tsx');
    const orders = src('src/app/pedidos/page.tsx');

    expect(css).toContain('.input-admin.has-leading-icon');
    expect(css).toContain('padding-left: 2.75rem');
    expect(css).toContain('.input-leading-icon');
    expect(css).toContain('pointer-events: none');

    expect(banner).toContain('admin-content mx-auto');
    expect(banner).toContain('email-verification-banner');
    expect(banner).toContain('email-verification-title');
    expect(banner).toContain('email-verification-copy');
    expect(banner).toContain('rounded-xl border border-amber-500/20');
    expect(banner).toContain('Confirme para liberar');
    expect(banner).toContain('grid-cols-[auto,1fr]');
    expect(banner).toContain('sm:grid-cols-[auto,1fr,auto]');
    expect(banner).toContain('w-full justify-center sm:w-auto');

    expect(tenantBadge).toContain('h-9');
    expect(tenantBadge).toContain('shrink-0');
    expect(tenantBadge).toContain('whitespace-nowrap');

    expect(orders).toContain('input-leading-icon');
    expect(orders).toContain('has-leading-icon');
  });

  it('keeps dashboard charts responsive on narrow screens', () => {
    const dashboard = src('src/app/page.tsx');
    const revenueChart = src('src/components/dashboard/RevenueChart.tsx');

    expect(dashboard).toContain('data-testid="top-products-ranking"');
    expect(dashboard).toContain('TopProductRankingItem');
    expect(dashboard).toContain('top-product-leader');
    expect(dashboard).toContain('min-w-0 flex-1');

    expect(revenueChart).toContain('flex-col gap-3 sm:flex-row');
    expect(revenueChart).toContain('min-h-11');
    expect(revenueChart).toContain('whitespace-nowrap');
    expect(revenueChart).toContain('shrink-0');
  });

  it('uses a polished top-products ranking and keeps plan status out of sidebar header', () => {
    const dashboard = src('src/app/page.tsx');
    const sidebar = src('src/components/layout/Sidebar.tsx');
    const tenantBadge = src('src/components/layout/TenantBadge.tsx');

    expect(dashboard).toContain('rank === 0');
    expect(dashboard).toContain('bg-gradient-to-r');
    expect(dashboard).not.toContain('ResponsiveContainer width="100%" height="100%"');

    expect(sidebar).not.toContain('data-testid="sidebar-plan-status"');
    expect(sidebar).not.toContain('<TenantBadge variant="sidebar" />');
    expect(sidebar).not.toContain('<TenantBadge />');

    expect(tenantBadge).toContain("variant?: 'default' | 'sidebar'");
    expect(tenantBadge).toContain("variant === 'sidebar'");
    expect(tenantBadge).toContain('max-w-full');
  });

  it('keeps sidebar header minimal and dark mode readable', () => {
    const sidebar = src('src/components/layout/Sidebar.tsx');
    const css = src('src/app/globals.css');

    expect(sidebar).not.toContain("import { NotificationBell }");
    expect(sidebar).not.toContain('<NotificationBell />');
    expect(sidebar).toContain('flex h-16 items-center justify-center border-b');

    expect(css).toContain(':root[data-theme="dark"] .bg-white');
    expect(css).toContain(':root[data-theme="dark"] .text-ink-950');
    expect(css).toContain(':root[data-theme="dark"] .border-ink-200');
    expect(css).toContain(':root[data-theme="dark"] .top-product-leader');
    expect(css).toContain(':root[data-theme="dark"] .email-verification-banner');
    expect(css).toContain('background-color: var(--surface) !important');
    expect(css).toContain('color: var(--text) !important');
  });

  it('does not auto-start tours again after a refresh', () => {
    const provider = src('src/components/tour/TourProvider.tsx');

    expect(provider).toContain("TOUR_AUTOSTARTED_KEY = 'thuram_tours_autostarted'");
    expect(provider).toContain('markTourAutostarted(tourId)');
    expect(provider).toContain('autostartedTours.includes(tourId)');
  });

  it('exposes a guided SMTP tour for the settings email tab', () => {
    const provider = src('src/components/tour/TourProvider.tsx');
    const tour = src('src/hooks/useTour.ts');
    const help = src('src/components/layout/HelpMenu.tsx');
    const topbar = src('src/components/layout/Topbar.tsx');
    const settingsPage = src('src/app/configuracoes/page.tsx');
    const integrationsPage = src('src/app/integracoes/page.tsx');

    expect(tour).toContain("'configure-email'");
    expect(tour).toContain('smtp-settings-panel');
    expect(tour).toContain('smtp-test-button');
    expect(provider).toContain("new URLSearchParams(window.location.search).get('tab')");
    expect(provider).toContain("'configure-email' : 'configure-payment'");
    expect(provider).toContain("window.addEventListener('thuram-settings-tab-change'");
    expect(provider).toContain("window.setTimeout(() => maybeStartTour('configure-email'), 100)");
    expect(help).toContain("id: 'configure-email'");
    expect(help).toContain('Configurar E-mail/SMTP');
    expect(help).toContain("href: '/configuracoes?tab=email'");
    expect(help).toContain('window.setTimeout(() => startTour(tour.id), 300)');
    expect(topbar).toContain("import { HelpMenu } from './HelpMenu'");
    expect(topbar).toContain('<HelpMenu placement="down" />');

    expect(settingsPage).toContain('data-tour="smtp-settings-panel"');
    expect(settingsPage).toContain('data-tour="smtp-credentials"');
    expect(settingsPage).toContain('data-tour="smtp-sender"');
    expect(settingsPage).toContain('data-tour="settings-save-button"');
    expect(settingsPage).toContain('data-tour="smtp-test-button"');
    expect(settingsPage).toContain('data-tour="smtp-template-preview"');
    expect(settingsPage).toContain('grid min-w-0 gap-4');
    expect(settingsPage).toContain('minmax(280px,340px)');
    expect(settingsPage).toContain('space-y-5 p-4 sm:p-5');
    expect(settingsPage).toContain('w-full items-center justify-center');
    expect(settingsPage).toContain('sm:w-auto sm:shrink-0');
    expect(settingsPage).toContain("window.dispatchEvent(new CustomEvent('thuram-settings-tab-change'");

    expect(integrationsPage).toContain("type: 'email' as const");
    expect(integrationsPage).toContain("activeModal === 'email'");
    expect(integrationsPage).not.toContain("type: 'smtp' as const");
  });

  it('repositions tour popovers after target scrolling settles', () => {
    const tourStep = src('src/components/tour/TourStep.tsx');

    expect(tourStep).toContain('const repositionTimer = window.setTimeout(calculatePosition, 350)');
    expect(tourStep).toContain('window.clearTimeout(repositionTimer)');
  });

  it('keeps the brand logo optically aligned in navigation headers', () => {
    const logo = src('src/components/brand/Logo.tsx');
    const sidebar = src('src/components/layout/Sidebar.tsx');

    expect(logo).toContain("verticalAlign: 'middle'");
    expect(logo).toContain("transform: 'translateY(-0.5px)'");
    expect(sidebar).toContain('justify-center');
    expect(sidebar).toContain('<Logo size="md" />');
  });

  it('keeps settings tabs on the basePath-safe settings route', () => {
    const settingsPage = src('src/app/configuracoes/page.tsx');

    expect(settingsPage).toContain("router.replace(`/configuracoes?${params.toString()}`");
    expect(settingsPage).not.toContain('window.location.pathname');
  });
});
