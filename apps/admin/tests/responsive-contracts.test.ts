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
});
