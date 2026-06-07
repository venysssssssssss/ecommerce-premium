'use client';

import React from 'react';

export interface Tab {
  key: string;
  label: string;
  icon?: React.ComponentType<{ className?: string }>;
  /** Optional count badge displayed next to label */
  count?: number;
}

export interface TabsNavProps {
  tabs: Tab[];
  activeTab: string;
  onTabChange: (key: string) => void;
}

export function TabsNav({ tabs, activeTab, onTabChange }: TabsNavProps) {
  return (
    <div
      className="flex gap-1 border-b border-[var(--border)] overflow-x-auto mb-6"
      role="tablist"
      data-testid="tabs-nav"
    >
      {tabs.map(({ key, label, icon: Icon, count }) => (
        <button
          key={key}
          onClick={() => onTabChange(key)}
          role="tab"
          aria-selected={activeTab === key}
          aria-controls={`tab-panel-${key}`}
          className={`relative flex items-center gap-2 px-4 py-3 text-sm font-medium whitespace-nowrap transition-colors ${
            activeTab === key
              ? 'text-[var(--accent-text)]'
              : 'text-[var(--text-soft)] hover:text-[var(--text)]'
          }`}
          data-testid={`tab-${key}`}
        >
          {Icon && <Icon className="h-4 w-4" />}
          {label}
          {count != null && (
            <span className={`
              inline-flex items-center justify-center min-w-[18px] h-[18px] px-1
              text-[10px] font-semibold rounded-full leading-none
              ${activeTab === key
                ? 'bg-[var(--accent)]/15 text-[var(--accent-text)]'
                : 'bg-[var(--ink-100)] text-[var(--text-soft)]'
              }
            `}>
              {count > 99 ? '99+' : count}
            </span>
          )}
          {/* Active underline with CSS transition */}
          <span
            className={`absolute bottom-0 left-0 right-0 h-0.5 rounded-full transition-all duration-200 ${
              activeTab === key
                ? 'bg-[var(--accent)] opacity-100 scale-x-100'
                : 'bg-[var(--accent)] opacity-0 scale-x-0'
            }`}
          />
        </button>
      ))}
    </div>
  );
}

export interface TabPanelProps {
  tabKey: string;
  activeTab: string;
  children: React.ReactNode;
}

export function TabPanel({ tabKey, activeTab, children }: TabPanelProps) {
  if (tabKey !== activeTab) return null;

  return (
    <div
      role="tabpanel"
      id={`tab-panel-${tabKey}`}
      data-testid={`tab-panel-${tabKey}`}
    >
      {children}
    </div>
  );
}
