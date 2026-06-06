'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';

export interface PaginationProps {
  page: number;
  totalPages: number;
  total?: number;
  onPageChange: (page: number) => void;
}

export function Pagination({ page, totalPages, total, onPageChange }: PaginationProps) {
  const [jumpInput, setJumpInput] = useState('');
  const [showJump, setShowJump] = useState(false);

  if (totalPages <= 1) return null;

  function handleJumpSubmit(e: React.FormEvent) {
    e.preventDefault();
    const num = parseInt(jumpInput, 10);
    if (num >= 1 && num <= totalPages) {
      onPageChange(num);
      setJumpInput('');
      setShowJump(false);
    }
  }

  return (
    <div
      className="flex items-center justify-between px-4 py-3 border-t border-[var(--border)]"
      data-testid="pagination"
    >
      <span className="text-xs text-[var(--text-soft)]">
        {total != null ? `${total} itens · ` : ''}Página {page} de {totalPages}
      </span>
      <div className="flex items-center gap-1">
        <button
          onClick={() => onPageChange(Math.max(1, page - 1))}
          disabled={page <= 1}
          className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-[var(--text-soft)] hover:text-[var(--accent-text)] disabled:opacity-30 transition-colors"
          aria-label="Página anterior"
          data-testid="pagination-prev"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        {/* Page numbers (show up to 5) */}
        {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
          let pageNum: number;
          if (totalPages <= 5) {
            pageNum = i + 1;
          } else if (page <= 3) {
            pageNum = i + 1;
          } else if (page >= totalPages - 2) {
            pageNum = totalPages - 4 + i;
          } else {
            pageNum = page - 2 + i;
          }
          return (
            <button
              key={pageNum}
              onClick={() => onPageChange(pageNum)}
              className={`min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-xs font-medium transition-colors ${
                pageNum === page
                  ? 'bg-green-50 text-green-700 border border-green-200'
                  : 'text-[var(--text-soft)] hover:text-[var(--text)] hover:bg-[var(--ink-50)]'
              }`}
              aria-label={`Página ${pageNum}`}
              aria-current={pageNum === page ? 'page' : undefined}
            >
              {pageNum}
            </button>
          );
        })}

        <button
          onClick={() => onPageChange(Math.min(totalPages, page + 1))}
          disabled={page >= totalPages}
          className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-[var(--text-soft)] hover:text-[var(--accent-text)] disabled:opacity-30 transition-colors"
          aria-label="Próxima página"
          data-testid="pagination-next"
        >
          <ChevronRight className="h-4 w-4" />
        </button>

        {/* Go to page (when > 10 pages) */}
        {totalPages > 10 && (
          <>
            {!showJump ? (
              <button
                onClick={() => setShowJump(true)}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-xs text-[var(--text-soft)] hover:text-[var(--text)] transition-colors"
                aria-label="Ir para página"
              >
                ...
              </button>
            ) : (
              <form onSubmit={handleJumpSubmit} className="flex items-center gap-1">
                <input
                  type="number"
                  min={1}
                  max={totalPages}
                  value={jumpInput}
                  onChange={(e) => setJumpInput(e.target.value)}
                  placeholder={String(page)}
                  className="input-admin w-14 text-center text-xs py-1.5 px-2"
                  autoFocus
                  onBlur={() => {
                    if (!jumpInput) setShowJump(false);
                  }}
                  aria-label="Ir para página"
                />
              </form>
            )}
          </>
        )}
      </div>
    </div>
  );
}
