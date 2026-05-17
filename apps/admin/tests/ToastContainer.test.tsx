import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { ToastProvider, useToast } from '@/hooks/useToast';
import { ToastContainer } from '@/components/ui/ToastContainer';
import userEvent from '@testing-library/user-event';

// ── Helper ───────────────────────────────────────────────────

function ToastContainerTester() {
  const toast = useToast();
  return (
    <div>
      <button data-testid="add-success" onClick={() => toast.success('Salvo com sucesso!')}>
        Success
      </button>
      <button data-testid="add-error" onClick={() => toast.error('Erro ao salvar')}>
        Error
      </button>
      <button data-testid="add-info" onClick={() => toast.info('Dica útil')}>
        Info
      </button>
      <button data-testid="add-warning" onClick={() => toast.warning('Cuidado!')}>
        Warning
      </button>
      <ToastContainer />
    </div>
  );
}

function renderWithProvider() {
  return render(
    <ToastProvider>
      <ToastContainerTester />
    </ToastProvider>,
  );
}

// ── Tests ────────────────────────────────────────────────────

describe('ToastContainer', () => {
  it('renders nothing when no toasts', () => {
    renderWithProvider();
    expect(screen.queryByTestId('toast-container')).not.toBeInTheDocument();
  });

  it('renders toast container when toast added', async () => {
    const user = userEvent.setup();
    renderWithProvider();

    await user.click(screen.getByTestId('add-success'));
    expect(screen.getByTestId('toast-container')).toBeInTheDocument();
  });

  it('renders success toast with correct role', async () => {
    const user = userEvent.setup();
    renderWithProvider();

    await user.click(screen.getByTestId('add-success'));
    expect(screen.getByTestId('toast-success')).toBeInTheDocument();
    expect(screen.getByTestId('toast-success')).toHaveAttribute('role', 'alert');
  });

  it('renders error toast', async () => {
    const user = userEvent.setup();
    renderWithProvider();

    await user.click(screen.getByTestId('add-error'));
    expect(screen.getByTestId('toast-error')).toBeInTheDocument();
  });

  it('renders info toast', async () => {
    const user = userEvent.setup();
    renderWithProvider();

    await user.click(screen.getByTestId('add-info'));
    expect(screen.getByTestId('toast-info')).toBeInTheDocument();
  });

  it('renders warning toast', async () => {
    const user = userEvent.setup();
    renderWithProvider();

    await user.click(screen.getByTestId('add-warning'));
    expect(screen.getByTestId('toast-warning')).toBeInTheDocument();
  });

  it('shows toast message text', async () => {
    const user = userEvent.setup();
    renderWithProvider();

    await user.click(screen.getByTestId('add-success'));
    expect(screen.getByText('Salvo com sucesso!')).toBeInTheDocument();
  });

  it('has close button with aria-label', async () => {
    const user = userEvent.setup();
    renderWithProvider();

    await user.click(screen.getByTestId('add-success'));
    expect(screen.getByLabelText('Fechar notificação')).toBeInTheDocument();
  });

  it('removes toast when close button clicked', async () => {
    const user = userEvent.setup();
    renderWithProvider();

    await user.click(screen.getByTestId('add-success'));
    expect(screen.getByTestId('toast-success')).toBeInTheDocument();

    await user.click(screen.getByLabelText('Fechar notificação'));
    expect(screen.queryByTestId('toast-success')).not.toBeInTheDocument();
  });

  it('has region role with label', async () => {
    const user = userEvent.setup();
    renderWithProvider();

    await user.click(screen.getByTestId('add-success'));
    expect(screen.getByTestId('toast-container')).toHaveAttribute('role', 'region');
    expect(screen.getByTestId('toast-container')).toHaveAttribute('aria-label', 'Notificações');
  });
});
