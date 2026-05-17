import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { ToastProvider, useToast, __resetIdCounter, type ToastVariant } from '@/hooks/useToast';

// ── Helper to access hook inside provider ────────────────────

function ToastTester({ action, variant = 'success', message = 'Test message' }: {
  action?: string;
  variant?: ToastVariant;
  message?: string;
}) {
  const toast = useToast();
  return (
    <div>
      <button data-testid="add-toast" onClick={() => toast.addToast(message, variant)}>
        Add
      </button>
      <button data-testid="add-success" onClick={() => toast.success('Success!')}>
        Success
      </button>
      <button data-testid="add-error" onClick={() => toast.error('Error!')}>
        Error
      </button>
      <button data-testid="add-info" onClick={() => toast.info('Info!')}>
        Info
      </button>
      <button data-testid="add-warning" onClick={() => toast.warning('Warning!')}>
        Warning
      </button>
      <button data-testid="add-persistent" onClick={() => toast.addToast('Persistent', 'info', { duration: 0 })}>
        Persistent
      </button>
      <div data-testid="toast-count">{toast.toasts.length}</div>
      {toast.toasts.map((t) => (
        <div key={t.id} data-testid={`toast-item-${t.id}`}>
          <span data-testid="toast-message">{t.message}</span>
          <span data-testid="toast-variant">{t.variant}</span>
          <button data-testid={`remove-${t.id}`} onClick={() => toast.removeToast(t.id)}>
            Remove
          </button>
        </div>
      ))}
    </div>
  );
}

function renderWithProvider(ui: React.ReactElement = <ToastTester />) {
  return render(<ToastProvider>{ui}</ToastProvider>);
}

// ── Tests ────────────────────────────────────────────────────

describe('useToast', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    __resetIdCounter();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('throws when used outside ToastProvider', () => {
    // Suppress console.error for this test
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<ToastTester />)).toThrow('useToast must be used within a <ToastProvider>');
    spy.mockRestore();
  });

  it('starts with zero toasts', () => {
    renderWithProvider();
    expect(screen.getByTestId('toast-count').textContent).toBe('0');
  });

  it('adds a toast via addToast', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderWithProvider();

    await user.click(screen.getByTestId('add-toast'));
    expect(screen.getByTestId('toast-count').textContent).toBe('1');
    expect(screen.getByText('Test message')).toBeInTheDocument();
  });

  it('adds success toast', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderWithProvider();

    await user.click(screen.getByTestId('add-success'));
    expect(screen.getByText('Success!')).toBeInTheDocument();
    expect(screen.getAllByTestId('toast-variant')[0].textContent).toBe('success');
  });

  it('adds error toast', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderWithProvider();

    await user.click(screen.getByTestId('add-error'));
    expect(screen.getByText('Error!')).toBeInTheDocument();
    expect(screen.getAllByTestId('toast-variant')[0].textContent).toBe('error');
  });

  it('adds info toast', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderWithProvider();

    await user.click(screen.getByTestId('add-info'));
    expect(screen.getByText('Info!')).toBeInTheDocument();
    expect(screen.getAllByTestId('toast-variant')[0].textContent).toBe('info');
  });

  it('adds warning toast', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderWithProvider();

    await user.click(screen.getByTestId('add-warning'));
    expect(screen.getByText('Warning!')).toBeInTheDocument();
    expect(screen.getAllByTestId('toast-variant')[0].textContent).toBe('warning');
  });

  it('auto-removes toast after default duration (4000ms)', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderWithProvider();

    await user.click(screen.getByTestId('add-toast'));
    expect(screen.getByTestId('toast-count').textContent).toBe('1');

    act(() => {
      vi.advanceTimersByTime(4001);
    });

    expect(screen.getByTestId('toast-count').textContent).toBe('0');
  });

  it('does NOT auto-remove toast with duration=0', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderWithProvider();

    await user.click(screen.getByTestId('add-persistent'));
    expect(screen.getByTestId('toast-count').textContent).toBe('1');

    act(() => {
      vi.advanceTimersByTime(10000);
    });

    // Still there!
    expect(screen.getByTestId('toast-count').textContent).toBe('1');
  });

  it('manually removes a toast', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderWithProvider();

    await user.click(screen.getByTestId('add-persistent'));
    expect(screen.getByTestId('toast-count').textContent).toBe('1');

    // Find the remove button for the first toast
    const removeButtons = screen.getAllByText('Remove');
    await user.click(removeButtons[0]);
    expect(screen.getByTestId('toast-count').textContent).toBe('0');
  });

  it('stacks multiple toasts', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderWithProvider();

    await user.click(screen.getByTestId('add-success'));
    await user.click(screen.getByTestId('add-error'));
    await user.click(screen.getByTestId('add-info'));
    expect(screen.getByTestId('toast-count').textContent).toBe('3');
  });

  it('returns toast id from addToast', async () => {
    let returnedId: string | undefined;
    function Tester() {
      const toast = useToast();
      return (
        <button onClick={() => { returnedId = toast.success('test'); }}>
          Go
        </button>
      );
    }
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<ToastProvider><Tester /></ToastProvider>);
    await user.click(screen.getByText('Go'));
    expect(returnedId).toBeDefined();
    expect(typeof returnedId).toBe('string');
  });
});
