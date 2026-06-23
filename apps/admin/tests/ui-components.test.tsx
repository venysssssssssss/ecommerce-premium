import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { SkeletonTable, SkeletonCards, SkeletonForm } from '@/components/ui/Skeletons';
import { AdminEmptyState } from '@/components/ui/AdminEmptyState';
import { PageHeader } from '@/components/ui/PageHeader';

// ── SkeletonTable ────────────────────────────────────────────

describe('SkeletonTable', () => {
  it('renders with default rows and columns', () => {
    render(<SkeletonTable />);
    expect(screen.getByTestId('skeleton-table')).toBeInTheDocument();
    // Default 5 rows + 1 header = 6 tr total, 6 columns each
    const rows = screen.getByTestId('skeleton-table').querySelectorAll('tbody tr');
    expect(rows.length).toBe(5);
  });

  it('renders custom row count', () => {
    render(<SkeletonTable rows={3} columns={4} />);
    const rows = screen.getByTestId('skeleton-table').querySelectorAll('tbody tr');
    expect(rows.length).toBe(3);
  });

  it('renders header with correct column count', () => {
    render(<SkeletonTable rows={2} columns={8} />);
    const headerCells = screen.getByTestId('skeleton-table').querySelectorAll('thead th');
    expect(headerCells.length).toBe(8);
  });
});

// ── SkeletonCards ────────────────────────────────────────────

describe('SkeletonCards', () => {
  it('renders with default count', () => {
    render(<SkeletonCards />);
    expect(screen.getByTestId('skeleton-cards')).toBeInTheDocument();
    const cards = screen.getByTestId('skeleton-cards').children;
    expect(cards.length).toBe(6);
  });

  it('renders custom count', () => {
    render(<SkeletonCards count={4} />);
    const cards = screen.getByTestId('skeleton-cards').children;
    expect(cards.length).toBe(4);
  });

  it('uses a statically generated desktop column class', () => {
    render(<SkeletonCards columns={4} />);
    expect(screen.getByTestId('skeleton-cards')).toHaveClass('lg:grid-cols-4');
  });
});

// ── SkeletonForm ─────────────────────────────────────────────

describe('SkeletonForm', () => {
  it('renders with default field count', () => {
    render(<SkeletonForm />);
    expect(screen.getByTestId('skeleton-form')).toBeInTheDocument();
  });

  it('renders custom field count', () => {
    render(<SkeletonForm fields={4} />);
    const inputs = screen.getByTestId('skeleton-form').querySelectorAll('.grid > div');
    expect(inputs.length).toBe(4);
  });
});

// ── AdminEmptyState ──────────────────────────────────────────

describe('AdminEmptyState', () => {
  it('renders title', () => {
    render(<AdminEmptyState title="Nenhum produto" />);
    expect(screen.getByText('Nenhum produto')).toBeInTheDocument();
  });

  it('renders description when provided', () => {
    render(
      <AdminEmptyState
        title="Vazio"
        description="Crie o primeiro item"
      />,
    );
    expect(screen.getByText('Crie o primeiro item')).toBeInTheDocument();
  });

  it('renders without description', () => {
    render(<AdminEmptyState title="Vazio" />);
    expect(screen.getByTestId('empty-state')).toBeInTheDocument();
  });

  it('renders action CTA when provided', () => {
    render(
      <AdminEmptyState
        title="Nenhum produto"
        action={<button>Criar Produto</button>}
      />,
    );
    expect(screen.getByText('Criar Produto')).toBeInTheDocument();
  });

  it('renders custom icon', () => {
    render(
      <AdminEmptyState
        title="Test"
        icon={<span data-testid="custom-icon">★</span>}
      />,
    );
    expect(screen.getByTestId('custom-icon')).toBeInTheDocument();
  });
});

// ── PageHeader ───────────────────────────────────────────────

describe('PageHeader', () => {
  it('renders title', () => {
    render(<PageHeader title="Produtos" />);
    expect(screen.getByText('Produtos')).toBeInTheDocument();
  });

  it('renders subtitle when provided', () => {
    render(<PageHeader title="Produtos" subtitle="42 produtos" />);
    expect(screen.getByText('42 produtos')).toBeInTheDocument();
  });

  it('renders action button when provided', () => {
    render(
      <PageHeader
        title="Produtos"
        action={<button data-testid="create-btn">Novo</button>}
      />,
    );
    expect(screen.getByTestId('create-btn')).toBeInTheDocument();
  });

  it('renders prefix (back button) when provided', () => {
    render(
      <PageHeader
        title="Editar Produto"
        prefix={<button data-testid="back-btn">← Voltar</button>}
      />,
    );
    expect(screen.getByTestId('back-btn')).toBeInTheDocument();
  });

  it('renders without optional props', () => {
    render(<PageHeader title="Dashboard" />);
    expect(screen.getByTestId('page-header')).toBeInTheDocument();
  });
});
