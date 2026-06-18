import type { ReactNode } from 'react';

export interface DataTableColumn<T> {
  key: string;
  header: ReactNode;
  align?: 'left' | 'right' | 'center';
  className?: string;
  render: (row: T) => ReactNode;
}

interface DataTableProps<T> {
  columns: DataTableColumn<T>[];
  rows: T[];
  getRowKey: (row: T) => string;
  emptyState?: ReactNode;
}

const ALIGN = {
  left: 'text-left',
  right: 'text-right',
  center: 'text-center',
} as const;

export function DataTable<T>({ columns, rows, getRowKey, emptyState }: DataTableProps<T>) {
  if (rows.length === 0 && emptyState) {
    return <div className="py-8 text-center text-sm text-ink-500">{emptyState}</div>;
  }

  return (
    <div className="overflow-x-hidden md:overflow-x-auto">
      <table className="w-full block md:table">
        <thead className="hidden md:table-header-group">
          <tr className="border-b border-ink-200">
            {columns.map((column) => (
              <th
                key={column.key}
                className={`px-4 py-2 eyebrow ${ALIGN[column.align ?? 'left']} ${column.className ?? ''}`}
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="block md:table-row-group">
          {rows.map((row) => (
            <tr key={getRowKey(row)} className="block md:table-row mb-4 md:mb-0 border border-ink-200 md:border-0 md:border-b md:border-ink-200/60 rounded-lg md:rounded-none p-4 md:p-0 bg-white md:bg-transparent shadow-sm md:shadow-none text-sm transition-colors hover:bg-ink-50">
              {columns.map((column) => (
                <td
                  key={column.key}
                  className={`flex md:table-cell items-center justify-between px-0 md:px-4 py-2 md:py-3 border-b border-ink-100 md:border-0 last:border-0 ${ALIGN[column.align ?? 'left']} ${column.className ?? ''}`}
                >
                  <div className="md:hidden font-medium text-ink-500 mr-4 whitespace-nowrap">
                    {column.header}
                  </div>
                  <div className="text-right md:text-left truncate md:whitespace-normal">
                    {column.render(row)}
                  </div>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
