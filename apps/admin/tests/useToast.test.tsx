import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, act, fireEvent } from '@testing-library/react';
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
    vi.useFakeTimers({ shouldAdvanceTime: true });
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

  it('adds a toast via addToast', () => {
    renderWithProvider();
    fireEvent.click(screen.getByTestId('add-toast'));
    expect(screen.getByTestId('toast-count').textContent).toBe('1');
    expect(screen.getByText('Test message')).toBeInTheDocument();
  });

  it('adds success toast', () => {
    renderWithProvider();
    fireEvent.click(screen.getByTestId('add-success'));
    expect(screen.getByText('Success!')).toBeInTheDocument();
    expect(screen.getAllByTestId('toast-variant')[0].textContent).toBe('success');
  });

  it('adds error toast', () => {
    renderWithProvider();
    fireEvent.click(screen.getByTestId('add-error'));
    expect(screen.getByText('Error!')).toBeInTheDocument();
    expect(screen.getAllByTestId('toast-variant')[0].textContent).toBe('error');
  });

  it('adds info toast', () => {
    renderWithProvider();
    fireEvent.click(screen.getByTestId('add-info'));
    expect(screen.getByText('Info!')).toBeInTheDocument();
    expect(screen.getAllByTestId('toast-variant')[0].textContent).toBe('info');
  });

  it('adds warning toast', () => {
    renderWithProvider();
    fireEvent.click(screen.getByTestId('add-warning'));
    expect(screen.getByText('Warning!')).toBeInTheDocument();
    expect(screen.getAllByTestId('toast-variant')[0].textContent).toBe('warning');
  });

  it('auto-removes toast after default duration (4000ms)', () => {
    renderWithProvider();
    fireEvent.click(screen.getByTestId('add-toast'));
    expect(screen.getByTestId('toast-count').textContent).toBe('1');
    act(() => {
      vi.advanceTimersByTime(4001);
    });
    expect(screen.getByTestId('toast-count').textContent).toBe('0');
  });

  it('does NOT auto-remove toast with duration=0', () => {
    renderWithProvider();
    fireEvent.click(screen.getByTestId('add-persistent'));
    expect(screen.getByTestId('toast-count').textContent).toBe('1');
    act(() => {
      vi.advanceTimersByTime(10000);
    });
    expect(screen.getByTestId('toast-count').textContent).toBe('1');
  });

  it('manually removes a toast', () => {
    renderWithProvider();
    fireEvent.click(screen.getByTestId('add-persistent'));
    expect(screen.getByTestId('toast-count').textContent).toBe('1');
    fireEvent.click(screen.getAllByText('Remove')[0]);
    expect(screen.getByTestId('toast-count').textContent).toBe('0');
  });

  it('stacks multiple toasts', () => {
    renderWithProvider();
    fireEvent.click(screen.getByTestId('add-success'));
    fireEvent.click(screen.getByTestId('add-error'));
    fireEvent.click(screen.getByTestId('add-info'));
    expect(screen.getByTestId('toast-count').textContent).toBe('3');
  });

  it('returns toast id from addToast', () => {
    let returnedId: string | undefined;
    function Tester() {
      const toast = useToast();
      return (
        <button onClick={() => { returnedId = toast.success('test'); }}>
          Go
        </button>
      );
    }
    render(<ToastProvider><Tester /></ToastProvider>);
    fireEvent.click(screen.getByText('Go'));
    expect(returnedId).toBeDefined();
    expect(typeof returnedId).toBe('string');
  });
});
