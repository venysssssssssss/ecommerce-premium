import { formatPrice } from '@/lib/format';

export interface ProductWhatsAppMessageInput {
  storeName: string;
  productName: string;
  productUrl: string;
  price?: number | null;
}

export interface CartWhatsAppMessageItem {
  product_name: string;
  quantity: number;
  total_price: number;
}

export interface CartWhatsAppMessageInput {
  storeName: string;
  checkoutUrl: string;
  total: number;
  items: CartWhatsAppMessageItem[];
  pixCode?: string | null;
}

export function normalizeWhatsAppNumber(number: string): string {
  return number.replace(/\D/g, '');
}

export function createWhatsAppUrl(number: string, message: string): string | null {
  const digits = normalizeWhatsAppNumber(number);
  if (!digits) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message.trim())}`;
}

export function buildProductWhatsAppMessage({
  storeName,
  productName,
  productUrl,
  price,
}: ProductWhatsAppMessageInput): string {
  const lines = [`Olá! Tenho interesse no produto ${productName} da ${storeName}.`];
  if (typeof price === 'number' && Number.isFinite(price)) {
    lines.push(`Preço: ${formatPrice(price)}`);
  }
  lines.push(`Link: ${productUrl}`);
  return lines.join('\n');
}

export function buildCartWhatsAppMessage({
  storeName,
  checkoutUrl,
  total,
  items,
  pixCode,
}: CartWhatsAppMessageInput): string {
  const lines = [`Olá! Quero finalizar este carrinho da ${storeName}:`];
  items.slice(0, 8).forEach((item) => {
    lines.push(`${item.quantity}x ${item.product_name} — ${formatPrice(item.total_price)}`);
  });
  if (items.length > 8) {
    lines.push(`+${items.length - 8} itens`);
  }
  lines.push(`Total: ${formatPrice(total)}`);
  if (pixCode) {
    lines.push(`Pix copia e cola: ${pixCode}`);
  }
  lines.push(`Link seguro: ${checkoutUrl}`);
  return lines.join('\n');
}
