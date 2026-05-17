import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { TabsNav, TabPanel } from '@/components/ui/TabsNav';

const tabs = [
  { key: 'details', label: 'Detalhes' },
  { key: 'media', label: 'Mídia' },
  { key: 'variants', label: 'Variantes' },
];

describe('TabsNav', () => {
  it('renders all tabs', () => {
    render(<TabsNav tabs={tabs} activeTab="details" onTabChange={vi.fn()} />);
    expect(screen.getByText('Detalhes')).toBeInTheDocument();
    expect(screen.getByText('Mídia')).toBeInTheDocument();
    expect(screen.getByText('Variantes')).toBeInTheDocument();
  });

  it('marks active tab with aria-selected=true', () => {
    render(<TabsNav tabs={tabs} activeTab="media" onTabChange={vi.fn()} />);
    expect(screen.getByTestId('tab-media')).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByTestId('tab-details')).toHaveAttribute('aria-selected', 'false');
  });

  it('calls onTabChange when tab clicked', async () => {
    const onTabChange = vi.fn();
    const user = userEvent.setup();
    render(<TabsNav tabs={tabs} activeTab="details" onTabChange={onTabChange} />);

    await user.click(screen.getByText('Variantes'));
    expect(onTabChange).toHaveBeenCalledWith('variants');
  });

  it('uses tablist role', () => {
    render(<TabsNav tabs={tabs} activeTab="details" onTabChange={vi.fn()} />);
    expect(screen.getByTestId('tabs-nav')).toHaveAttribute('role', 'tablist');
  });

  it('each button has tab role', () => {
    render(<TabsNav tabs={tabs} activeTab="details" onTabChange={vi.fn()} />);
    expect(screen.getByTestId('tab-details')).toHaveAttribute('role', 'tab');
    expect(screen.getByTestId('tab-media')).toHaveAttribute('role', 'tab');
  });
});

describe('TabPanel', () => {
  it('renders children when active', () => {
    render(
      <TabPanel tabKey="details" activeTab="details">
        <p>Content here</p>
      </TabPanel>,
    );
    expect(screen.getByText('Content here')).toBeInTheDocument();
  });

  it('renders nothing when not active', () => {
    render(
      <TabPanel tabKey="media" activeTab="details">
        <p>Hidden content</p>
      </TabPanel>,
    );
    expect(screen.queryByText('Hidden content')).not.toBeInTheDocument();
  });

  it('has tabpanel role when active', () => {
    render(
      <TabPanel tabKey="details" activeTab="details">
        <p>Content</p>
      </TabPanel>,
    );
    expect(screen.getByTestId('tab-panel-details')).toHaveAttribute('role', 'tabpanel');
  });
});
