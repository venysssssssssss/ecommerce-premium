/**
 * Format a number as Brazilian Real (BRL).
 * Example: formatPrice(1234.56) => "R$ 1.234,56"
 */
export function formatPrice(value: number): string {
  return `R$ ${value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
