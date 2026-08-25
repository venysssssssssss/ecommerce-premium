import { describe, expect, it } from 'vitest';

import {
  buildCartWhatsAppMessage,
  buildProductWhatsAppMessage,
  createWhatsAppUrl,
} from '@/lib/whatsapp';

// Intl BRL output uses NBSP after "R$"; normalize for readable assertions.
const nbsp = /\u00A0/g;

describe('WhatsApp commerce helpers', () => {
  it('normalizes the store number and encodes a PT-BR product message', () => {
    const message = buildProductWhatsAppMessage({
      storeName: 'Loja Ágil',
      productName: 'Tênis Premium',
      productUrl: 'https://loja.test/produtos/tenis-premium?source=whatsapp',
      price: 129.9,
    });

    const url = createWhatsAppUrl('+55 (11) 99999-9999', message);

    expect(url).toMatch(/^https:\/\/wa\.me\/5511999999999\?text=/);
    const decoded = decodeURIComponent(new URL(url!).searchParams.get('text') || '');
    expect(decoded).toContain('Olá! Tenho interesse no produto Tênis Premium da Loja Ágil.');
    expect(decoded.replace(nbsp, ' ')).toContain('Preço: R$ 129,90');
    expect(decoded).toContain('https://loja.test/produtos/tenis-premium?source=whatsapp');
  });

  it('builds cart messages with checkout link and optional Pix copy-paste code', () => {
    const message = buildCartWhatsAppMessage({
      storeName: 'Loja Ágil',
      checkoutUrl: 'https://loja.test/checkout/cart-1?source=whatsapp',
      total: 259.8,
      pixCode: '000201PIX',
      items: [
        { product_name: 'Tênis Premium', quantity: 2, total_price: 259.8 },
      ],
    });

    expect(message.replace(nbsp, ' ')).toContain('2x Tênis Premium — R$ 259,80');
    expect(message.replace(nbsp, ' ')).toContain('Total: R$ 259,80');
    expect(message).toContain('Pix copia e cola: 000201PIX');
    expect(message).toContain('https://loja.test/checkout/cart-1?source=whatsapp');
  });

  it('returns null when WhatsApp number is disabled or empty', () => {
    expect(createWhatsAppUrl('', 'Oi')).toBeNull();
    expect(createWhatsAppUrl('sem número', 'Oi')).toBeNull();
  });
});
