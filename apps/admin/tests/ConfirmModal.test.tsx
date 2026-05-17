import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { ConfirmModal } from '@/components/ui/ConfirmModal';

describe('ConfirmModal', () => {
  const defaultProps = {
    open: true,
    title: 'Confirmar exclusão',
    description: 'Esta ação é irreversível.',
    onConfirm: vi.fn(),
    onCancel: vi.fn(),
  };

  it('renders nothing when closed', () => {
    render(<ConfirmModal {...defaultProps} open={false} />);
    expect(screen.queryByTestId('confirm-modal')).not.toBeInTheDocument();
  });

  it('renders title and description when open', () => {
    render(<ConfirmModal {...defaultProps} />);
    expect(screen.getByText('Confirmar exclusão')).toBeInTheDocument();
    expect(screen.getByText('Esta ação é irreversível.')).toBeInTheDocument();
  });

  it('renders default button labels', () => {
    render(<ConfirmModal {...defaultProps} />);
    expect(screen.getByTestId('confirm-modal-confirm').textContent).toBe('Confirmar');
    expect(screen.getByTestId('confirm-modal-cancel').textContent).toBe('Cancelar');
  });

  it('renders custom button labels', () => {
    render(<ConfirmModal {...defaultProps} confirmLabel="Sim, excluir" cancelLabel="Voltar" />);
    expect(screen.getByTestId('confirm-modal-confirm').textContent).toBe('Sim, excluir');
    expect(screen.getByTestId('confirm-modal-cancel').textContent).toBe('Voltar');
  });

  it('calls onConfirm when confirm button clicked', async () => {
    const onConfirm = vi.fn();
    const user = userEvent.setup();
    render(<ConfirmModal {...defaultProps} onConfirm={onConfirm} />);

    await user.click(screen.getByTestId('confirm-modal-confirm'));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('calls onCancel when cancel button clicked', async () => {
    const onCancel = vi.fn();
    const user = userEvent.setup();
    render(<ConfirmModal {...defaultProps} onCancel={onCancel} />);

    await user.click(screen.getByTestId('confirm-modal-cancel'));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('calls onCancel when backdrop clicked', async () => {
    const onCancel = vi.fn();
    const user = userEvent.setup();
    render(<ConfirmModal {...defaultProps} onCancel={onCancel} />);

    await user.click(screen.getByTestId('confirm-modal'));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('shows loading state', () => {
    render(<ConfirmModal {...defaultProps} loading={true} />);
    expect(screen.getByTestId('confirm-modal-confirm').textContent).toBe('Aguarde...');
    expect(screen.getByTestId('confirm-modal-confirm')).toBeDisabled();
  });

  it('has proper aria attributes', () => {
    render(<ConfirmModal {...defaultProps} />);
    const dialog = screen.getByTestId('confirm-modal');
    expect(dialog).toHaveAttribute('role', 'dialog');
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).toHaveAttribute('aria-labelledby', 'confirm-modal-title');
  });

  it('renders without description', () => {
    render(<ConfirmModal {...defaultProps} description={undefined} />);
    expect(screen.getByText('Confirmar exclusão')).toBeInTheDocument();
  });
});
