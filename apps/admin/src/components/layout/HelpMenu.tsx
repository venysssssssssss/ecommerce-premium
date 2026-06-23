'use client';

import React, { useState, useRef, useEffect } from 'react';
import { HelpCircle, ChevronUp } from 'lucide-react';
import { useTour, TourId } from '@/hooks/useTour';

export function HelpMenu() {
  const [isOpen, setIsOpen] = useState(false);
  const { startTour } = useTour();
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const tours: { id: TourId; label: string }[] = [
    { id: 'first-access', label: 'Primeiro Acesso (Painel)' },
    { id: 'create-product', label: 'Criar Produto' },
    { id: 'manage-order', label: 'Gerenciar Pedido' },
    { id: 'configure-payment', label: 'Configurar Pagamento' },
  ];

  function handleTriggerTour(tourId: TourId) {
    startTour(tourId);
    setIsOpen(false);
  }

  return (
    <div className="relative inline-block text-left" ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-1 text-[11px] text-ink-400 hover:text-ink-700 transition-colors"
        aria-expanded={isOpen}
        aria-haspopup="true"
        aria-label="Menu de Ajuda e Tours"
        data-tour-help-trigger
      >
        <HelpCircle className="h-3 w-3" />
        Ajuda
        <ChevronUp className={`h-2.5 w-2.5 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <div
          className="admin-surface absolute bottom-6 right-0 z-50 mb-2 w-52 max-w-[calc(100vw-2rem)] origin-bottom-right rounded-lg border border-[var(--border)] p-1.5 shadow-lg ring-1 ring-black/5"
          role="menu"
          aria-orientation="vertical"
        >
          <div className="px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-ink-400 border-b border-ink-100 mb-1">
            Rever Tours
          </div>
          {tours.map((t) => (
            <button
              key={t.id}
              onClick={() => handleTriggerTour(t.id)}
              className="flex w-full items-center rounded-md px-2.5 py-1.5 text-left text-xs font-medium text-ink-600 hover:bg-ink-50 hover:text-ink-950 transition-colors"
              role="menuitem"
              data-tour-help-item={t.id}
            >
              {t.label}
            </button>
          ))}
          <div className="border-t border-ink-100 mt-1 pt-1.5">
            <button
              onClick={() => {
                window.dispatchEvent(new KeyboardEvent('keydown', { key: '?' }));
                setIsOpen(false);
              }}
              className="flex w-full items-center rounded-md px-2.5 py-1.5 text-left text-xs font-medium text-ink-600 hover:bg-ink-50 hover:text-ink-950 transition-colors"
              role="menuitem"
            >
              Atalhos de Teclado
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
