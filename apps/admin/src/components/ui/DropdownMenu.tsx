'use client';

import { useState, useRef, useEffect, useCallback } from 'react';

export interface DropdownMenuItem {
  key: string;
  label: string;
  icon?: React.ReactNode;
  variant?: 'default' | 'danger';
  divider?: boolean;
  disabled?: boolean;
  onClick: () => void;
}

interface DropdownMenuProps {
  trigger: React.ReactNode;
  items: DropdownMenuItem[];
  align?: 'left' | 'right';
}

export function DropdownMenu({ trigger, items, align = 'left' }: DropdownMenuProps) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const menuRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLDivElement>(null);

  const close = useCallback(() => {
    setOpen(false);
    setActiveIndex(-1);
  }, []);

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    function handleClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        close();
      }
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [open, close]);

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        close();
      }
    }
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [open, close]);

  // Keyboard navigation
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      const enabledItems = items.filter((i) => !i.disabled);
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((i) => {
          const next = Math.min(i + 1, enabledItems.length - 1);
          const target = items.indexOf(enabledItems[next]);
          return target;
        });
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((i) => {
          const prev = Math.max(i - 1, 0);
          const prevEnabled = enabledItems[prev];
          if (!prevEnabled) {
            // Go to last enabled
            const last = enabledItems[enabledItems.length - 1];
            return items.indexOf(last);
          }
          return items.indexOf(prevEnabled);
        });
      } else if (e.key === 'Enter' && activeIndex >= 0) {
        e.preventDefault();
        const item = items[activeIndex];
        if (item && !item.disabled) {
          item.onClick();
          close();
        }
      } else if (e.key === 'Escape') {
        e.preventDefault();
        close();
      }
    },
    [items, activeIndex, close],
  );

  return (
    <div className="relative inline-block">
      <div
        ref={triggerRef}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setOpen((v) => !v);
          }
        }}
        role="button"
        tabIndex={0}
        aria-haspopup="true"
        aria-expanded={open}
      >
        {trigger}
      </div>

      {open && (
        <div
          ref={menuRef}
          role="menu"
          onKeyDown={handleKeyDown}
          className={`admin-surface absolute z-[150] mt-1 min-w-[180px] max-w-[calc(100vw-2rem)] border border-[var(--border)] rounded-xl shadow-lg py-1 animate-[scaleIn_0.15s_ease-out] ${
            align === 'right' ? 'right-0' : 'left-0'
          }`}
        >
          {items.map((item, i) => {
            if (item.divider) {
              return <div key={item.key} className="my-1 border-t border-[var(--border)]" />;
            }

            const isActive = i === activeIndex;
            const isDanger = item.variant === 'danger';

            return (
              <button
                key={item.key}
                role="menuitem"
                disabled={item.disabled}
                onClick={() => {
                  if (!item.disabled) {
                    item.onClick();
                    close();
                  }
                }}
                onMouseEnter={() => setActiveIndex(i)}
                className={`w-full flex items-center gap-2 px-3 py-2 text-sm text-left transition-colors ${
                  item.disabled
                    ? 'opacity-40 cursor-not-allowed'
                    : isActive
                      ? isDanger
                        ? 'bg-[var(--danger-tint)] text-[var(--danger)]'
                        : 'bg-[var(--ink-50)] text-[var(--text)]'
                      : isDanger
                        ? 'text-[var(--danger)] hover:bg-[var(--danger-tint)]'
                        : 'text-[var(--text-soft)] hover:bg-[var(--ink-50)] hover:text-[var(--text)]'
                }`}
              >
                {item.icon && (
                  <span className="h-4 w-4 flex items-center justify-center shrink-0">
                    {item.icon}
                  </span>
                )}
                {item.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
