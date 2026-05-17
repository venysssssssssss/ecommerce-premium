'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';

export interface PaginationProps {
  page: number;
  totalPages: number;
  total?: number;
  onPageChange: (page: number) => void;
}

export function Pagination({ page, totalPages, total, onPageChange }: PaginationProps) {
  if (totalPages <= 1) return null;

  return (
    <div
      className="flex items-center justify-between px-4 py-3 border-t border-[#2E2E2E]"
      data-testid="pagination"
    >
      <span className="text-xs text-premium-muted">
        {total != null ? `${total} itens · ` : ''}Página {page} de {totalPages}
      </span>
      <div className="flex items-center gap-1">
        <button
          onClick={() => onPageChange(Math.max(1, page - 1))}
          disabled={page <= 1}
          className="p-1.5 rounded-lg text-premium-muted hover:text-gold disabled:opacity-30 transition-colors"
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
              className={`w-8 h-8 rounded-lg text-xs font-medium transition-colors ${
                pageNum === page
                  ? 'bg-gold/10 text-gold border border-gold/20'
                  : 'text-premium-muted hover:text-[#F5F5F5] hover:bg-[#242424]'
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
          className="p-1.5 rounded-lg text-premium-muted hover:text-gold disabled:opacity-30 transition-colors"
          aria-label="Próxima página"
          data-testid="pagination-next"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
