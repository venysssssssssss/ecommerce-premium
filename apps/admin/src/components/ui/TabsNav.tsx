'use client';

import React from 'react';

export interface Tab {
  key: string;
  label: string;
  icon?: React.ComponentType<{ className?: string }>;
}

export interface TabsNavProps {
  tabs: Tab[];
  activeTab: string;
  onTabChange: (key: string) => void;
}

export function TabsNav({ tabs, activeTab, onTabChange }: TabsNavProps) {
  return (
    <div
      className="flex gap-1 border-b border-[#2E2E2E] overflow-x-auto mb-6"
      role="tablist"
      data-testid="tabs-nav"
    >
      {tabs.map(({ key, label, icon: Icon }) => (
        <button
          key={key}
          onClick={() => onTabChange(key)}
          role="tab"
          aria-selected={activeTab === key}
          aria-controls={`tab-panel-${key}`}
          className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
            activeTab === key
              ? 'border-gold text-gold'
              : 'border-transparent text-[#A0A0A0] hover:text-[#F5F5F5]'
          }`}
          data-testid={`tab-${key}`}
        >
          {Icon && <Icon className="h-4 w-4" />}
          {label}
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
