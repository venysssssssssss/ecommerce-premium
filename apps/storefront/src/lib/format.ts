/**
 * Format a number as Brazilian Real (BRL).
 * Example: formatPrice(1234.56) => "R$ 1.234,56"
 */
const brl = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

export function formatPrice(value: number): string {
  return brl.format(value);
}

/**
 * Format a date as a short Brazilian date.
 * Example: formatDateBR("2026-08-25T12:00:00Z") => "25 de ago. de 2026"
 */
export function formatDateBR(value: string | Date): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}
