'use client';

import Link from 'next/link';
import { useStoreConfig } from '@/components/layout/Providers';

const PAYMENT_LABELS: Record<string, string> = {
  pix: 'PIX',
  card: 'Cartão',
  boleto: 'Boleto',
};

export function Footer() {
  const config = useStoreConfig();
  const whatsapp = config.merch.whatsapp;

  return (
    <footer className="mt-16 border-t border-hair-strong">
      {/* ── Benefits Strip ── */}
      <div className="border-b border-hair">
        <div className="wrap py-8 grid grid-cols-2 md:grid-cols-4 gap-6">
          {[
            { label: 'Envio', desc: 'Para todo Brasil' },
            { label: 'Pagamento', desc: config.merch.payment_priority.map(p => PAYMENT_LABELS[p] || p).join(' · ') },
            { label: 'Garantia', desc: 'Compra segura' },
            { label: 'Atendimento', desc: whatsapp.enabled ? 'WhatsApp' : 'E-mail' },
          ].map(({ label, desc }) => (
            <div key={label}>
              <span className="eyebrow block mb-1">{label}</span>
              <span className="font-mono text-sm text-ink">{desc}</span>
            </div>
          ))}
        </div>
      </div>

      {/* ── Main Footer ── */}
      <div className="wrap py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 md:gap-12">
          {/* Brand */}
          <div>
            <h3 className="display text-xl text-ink mb-3">
              {config.theme.wordmark}
            </h3>
            <p className="text-sm text-ink-2 leading-relaxed max-w-[28ch]">
              {config.store.name} — sua loja online de confiança.
            </p>
            {whatsapp.enabled && (
              <a
                href={`https://wa.me/${whatsapp.number.replace(/\D/g, '')}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block mt-4 micro text-accent hover:text-ink transition-colors"
              >
                WhatsApp →
              </a>
            )}
          </div>

          {/* Categories */}
          <div>
            <h4 className="eyebrow mb-4">Categorias</h4>
            <ul className="space-y-2">
              {config.merch.featured_categories.slice(0, 6).map((cat) => (
                <li key={cat}>
                  <Link
                    href={`/produtos?category=${cat}`}
                    className="text-sm text-ink-2 hover:text-accent transition-colors capitalize"
                  >
                    {cat.replace(/-/g, ' ')}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Support */}
          <div>
            <h4 className="eyebrow mb-4">Atendimento</h4>
            <ul className="space-y-2">
              {whatsapp.enabled && (
                <li>
                  <a
                    href={`https://wa.me/${whatsapp.number.replace(/\D/g, '')}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm text-ink-2 hover:text-accent transition-colors"
                  >
                    WhatsApp
                  </a>
                </li>
              )}
              <li><Link href="/trocas" className="text-sm text-ink-2 hover:text-accent transition-colors">Trocas e Devoluções</Link></li>
              <li><Link href="/privacidade" className="text-sm text-ink-2 hover:text-accent transition-colors">Privacidade</Link></li>
              <li><Link href="/termos" className="text-sm text-ink-2 hover:text-accent transition-colors">Termos de Uso</Link></li>
            </ul>
          </div>

          {/* Payment */}
          <div>
            <h4 className="eyebrow mb-4">Pagamento</h4>
            <div className="space-y-2">
              {config.merch.payment_priority.map((method) => (
                <div
                  key={method}
                  className="border border-hair rounded-theme p-3"
                >
                  <span className="font-mono text-xs tracking-wider uppercase text-ink-2 block">
                    {method === config.merch.payment_priority[0] ? 'Preferencial' : 'Aceito'}
                  </span>
                  <span className="font-mono text-sm font-semibold text-ink">
                    {PAYMENT_LABELS[method] || method}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* ── Bottom Rule ── */}
        <hr className="rule-strong mt-10 mb-6" />
        <div className="flex flex-col md:flex-row justify-between items-center gap-2">
          <p className="micro text-ink-2" suppressHydrationWarning>
            &copy; {new Date().getFullYear()} {config.store.name}. Todos os direitos reservados.
          </p>
          <p className="micro text-ink-2">
            {config.store.currency} · {config.store.timezone.split('/')[1]}
          </p>
        </div>
      </div>
    </footer>
  );
}
