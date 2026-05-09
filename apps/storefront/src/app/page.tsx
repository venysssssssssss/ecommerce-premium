import Link from 'next/link';
import { ArrowRight, Smartphone, Shield, Phone, Headphones, Cable, Car, Zap } from 'lucide-react';
import { Button } from '@/components/ui/button';

const categories = [
  { icon: Smartphone, name: 'Celulares', href: '/produtos', color: 'text-gold' },
  { icon: Shield, name: 'Capinhas', href: '/produtos', color: 'text-blue-400' },
  { icon: Phone, name: 'Películas', href: '/produtos', color: 'text-cyan-400' },
  { icon: Zap, name: 'Carregadores', href: '/produtos', color: 'text-yellow-400' },
  { icon: Cable, name: 'Cabos', href: '/produtos', color: 'text-orange-400' },
  { icon: Headphones, name: 'Fones', href: '/produtos', color: 'text-purple-400' },
  { icon: Car, name: 'Suportes', href: '/produtos', color: 'text-emerald-400' },
];

const featuredProducts = [
  {
    name: 'iPhone 11 128GB Seminovo',
    price: 'R$ 1.899',
    condition: 'Seminovo',
    image: 'iphone',
  },
  {
    name: 'Samsung Galaxy A15',
    price: 'R$ 1.299',
    condition: 'Novo',
    image: 'galaxy',
  },
  {
    name: 'Capinha Anti-impacto iPhone 11',
    price: 'R$ 49,90',
    condition: null,
    image: 'capinha',
  },
  {
    name: 'Fone Bluetooth TWS',
    price: 'R$ 89,90',
    condition: null,
    image: 'fone',
  },
];

export default function HomePage() {
  return (
    <>
      {/* Hero Section */}
      <section className="relative bg-gradient-hero overflow-hidden">
        <div className="absolute inset-0 bg-gradient-gold opacity-5" />
        <div className="absolute top-20 right-0 w-96 h-96 bg-gold/5 rounded-full blur-3xl" />
        <div className="absolute bottom-0 left-0 w-64 h-64 bg-gold/5 rounded-full blur-3xl" />

        <div className="max-w-7xl mx-auto px-4 py-20 md:py-32 relative">
          <div className="max-w-2xl">
            <span className="inline-block px-3 py-1 bg-gold/10 border border-gold/20 rounded-full text-gold text-sm font-medium mb-4">
              Qualidade e Garantia
            </span>
            <h1 className="text-4xl md:text-6xl font-bold leading-tight mb-6">
              Tecnologia <span className="gradient-text">Premium</span> ao seu alcance
            </h1>
            <p className="text-lg text-premium-muted mb-8 leading-relaxed">
              Celulares seminovos com garantia, acessórios de qualidade e assistência
              técnica especializada. Tudo em um só lugar.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link href="/produtos">
                <Button size="lg">
                  Ver Produtos
                  <ArrowRight className="h-5 w-5" />
                </Button>
              </Link>
              <a
                href="https://wa.me/5511999999999"
                target="_blank"
                rel="noopener noreferrer"
              >
                <Button variant="whatsapp" size="lg">
                  <Phone className="h-5 w-5" />
                  Chamar no WhatsApp
                </Button>
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Categories Grid */}
      <section className="max-w-7xl mx-auto px-4 py-16">
        <h2 className="text-2xl font-bold mb-8">
          <span className="gradient-text">Categorias</span>
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7 gap-4">
          {categories.map(({ icon: Icon, name, href, color }) => (
            <Link
              key={name}
              href={href}
              className="card-premium p-6 flex flex-col items-center gap-3 text-center group"
            >
              <div
                className={`h-12 w-12 rounded-2xl bg-surface flex items-center justify-center ${color} group-hover:scale-110 transition-transform`}
              >
                <Icon className="h-6 w-6" />
              </div>
              <span className="text-sm font-medium text-premium-text group-hover:text-gold transition-colors">
                {name}
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* Featured Products */}
      <section className="max-w-7xl mx-auto px-4 py-16">
        <div className="flex items-center justify-between mb-8">
          <h2 className="text-2xl font-bold">
            <span className="gradient-text">Destaques</span>
          </h2>
          <Link href="/produtos" className="text-gold text-sm hover:underline">
            Ver todos
          </Link>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {featuredProducts.map((product) => (
            <Link
              key={product.name}
              href={`/produtos/${product.name.toLowerCase().replace(/ /g, '-')}`}
              className="card-premium overflow-hidden group"
            >
              {/* Image placeholder */}
              <div className="aspect-square bg-gradient-to-br from-surface to-surface-dark flex items-center justify-center">
                <div className="text-center">
                  <Smartphone className="h-16 w-16 text-gold/30 mx-auto mb-2" />
                  <span className="text-xs text-premium-muted">Imagem do produto</span>
                </div>
              </div>
              <div className="p-4">
                {product.condition && (
                  <span className="badge-success mb-2 inline-block">{product.condition}</span>
                )}
                <h3 className="font-medium text-premium-text group-hover:text-gold transition-colors line-clamp-2">
                  {product.name}
                </h3>
                <div className="mt-2 flex items-center justify-between">
                  <span className="text-lg font-bold text-gold">{product.price}</span>
                  <span className="text-xs text-premium-muted">ou 12x</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* CTA Section */}
      <section className="relative py-20">
        <div className="absolute inset-0 bg-gradient-gold opacity-5" />
        <div className="max-w-3xl mx-auto px-4 text-center relative">
          <h2 className="text-3xl font-bold mb-4">
            Precisa de <span className="gradient-text">ajuda</span>?
          </h2>
          <p className="text-premium-muted mb-8">
            Nossa equipe está pronta para te atender. Escolha o produto ideal pelo WhatsApp.
          </p>
          <a
            href="https://wa.me/5511999999999"
            target="_blank"
            rel="noopener noreferrer"
          >
            <Button variant="whatsapp" size="xl">
              <Phone className="h-5 w-5" />
              Falar com Atendente
            </Button>
          </a>
        </div>
      </section>
    </>
  );
}
