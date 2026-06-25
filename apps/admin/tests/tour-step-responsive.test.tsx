import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { TourStep } from '@/components/tour/TourStep';

const step = {
  target: 'body',
  title: 'Teste de tour',
  content: 'Conteudo do pop-up do tutorial.',
  placement: 'top' as const,
};

describe('TourStep responsive contract', () => {
  it('uses viewport-constrained sizing instead of fixed popover width', () => {
    render(
      <TourStep
        step={step}
        stepIdx={0}
        totalSteps={1}
        onNext={vi.fn()}
        onPrev={vi.fn()}
        onSkip={vi.fn()}
      />,
    );

    const dialog = screen.getByRole('dialog');
    expect(dialog.className).not.toContain('w-[320px]');
    expect(dialog.className).toContain('max-w-[calc(100vw-32px)]');
    expect(dialog.className).toContain('max-h-[calc(100dvh-32px)]');
  });
});
