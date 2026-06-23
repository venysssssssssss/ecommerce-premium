import Link from 'next/link';
import { Phone, MapPin, Clock, ShieldCheck, Truck } from 'lucide-react';

const footerLinks = {
  produtos: [
    { label: 'Celulares', href: '/produtos' },
    { label: 'Capinhas', href: '/produtos' },
    { label: 'Películas', href: '/produtos' },
    { label: 'Carregadores', href: '/produtos' },
    { label: 'Fones', href: '/produtos' },
    { label: 'Acessórios', href: '/produtos' },
  ],
  atendimento: [
    { label: 'WhatsApp', href: 'https://wa.me/5511999999999' },
    { label: 'Contato', href: '/contato' },
    { label: 'Trocas e Devoluções', href: '/trocas' },
    { label: 'Política de Privacidade', href: '/privacidade' },
    { label: 'Termos de Uso', href: '/termos' },
  ],
};

export function Footer() {
  return (
    <footer className="bg-surface-dark border-t border-border mt-16">
      {/* Benefits Bar */}
      <div className="border-b border-border">
        <div className="max-w-7xl mx-auto px-4 py-8 grid grid-cols-2 md:grid-cols-4 gap-6">
          {[
            { icon: Truck, title: 'Entrega Rápida', desc: 'Capital e região' },
            { icon: MapPin, title: 'Retirada na Loja', desc: 'Centro — SP' },
            { icon: ShieldCheck, title: 'Garantia', desc: '90 dias nos produtos' },
            { icon: Clock, title: 'Suporte Rápido', desc: 'WhatsApp 24h' },
          ].map(({ icon: Icon, title, desc }) => (
            <div key={title} className="flex items-center gap-3">
              <Icon className="h-8 w-8 text-gold shrink-0" />
              <div>
                <p className="text-sm font-semibold text-premium-text">{title}</p>
                <p className="text-xs text-premium-muted">{desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Main Footer */}
      <div className="max-w-7xl mx-auto px-4 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          {/* Store Info */}
          <div>
            <h3 className="text-lg font-bold mb-4">
              <span className="text-gold">FAST SHOPPING</span>
              <span className="text-premium-text">CELL</span>
            </h3>
            <p className="text-sm text-premium-muted leading-relaxed">
              Sua loja premium de celulares, acessórios e assistência técnica.
              Qualidade, garantia e o melhor atendimento.
            </p>
            <a
              href="https://wa.me/5511999999999"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 mt-4 text-gold hover:text-gold-light transition-colors"
            >
              <Phone className="h-4 w-4" />
              <span className="text-sm font-medium">(11) 99999-9999</span>
            </a>
          </div>

          {/* Product Links */}
          <div>
            <h4 className="text-sm font-semibold text-premium-text mb-4">Produtos</h4>
            <ul className="space-y-2">
              {footerLinks.produtos.map((link) => (
                <li key={link.label}>
                  <Link
                    href={link.href}
                    className="text-sm text-premium-muted hover:text-gold transition-colors"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Support Links */}
          <div>
            <h4 className="text-sm font-semibold text-premium-text mb-4">Atendimento</h4>
            <ul className="space-y-2">
              {footerLinks.atendimento.map((link) => (
                <li key={link.label}>
                  <Link
                    href={link.href}
                    className="text-sm text-premium-muted hover:text-gold transition-colors"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Payment Badge */}
          <div>
            <h4 className="text-sm font-semibold text-premium-text mb-4">Pagamento</h4>
            <div className="space-y-2">
              <div className="bg-surface rounded-lg p-3 border border-border">
                <p className="text-xs text-premium-muted mb-1">Pagamento via</p>
                <p className="text-sm font-semibold text-success">PIX</p>
                <p className="text-xs text-premium-muted mt-1">Aprovação instantânea</p>
              </div>
              <div className="bg-surface rounded-lg p-3 border border-border">
                <p className="text-xs text-premium-muted mb-1">Também aceitamos</p>
                <p className="text-sm font-semibold text-premium-text">Pagamento na Retirada</p>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-border text-center">
          <p className="text-xs text-premium-muted">
            &copy; {new Date().getFullYear()} FAST SHOPPING. Todos os direitos reservados.
          </p>
        </div>
      </div>
    </footer>
  );
}
