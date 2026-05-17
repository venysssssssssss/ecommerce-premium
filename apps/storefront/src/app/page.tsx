import Link from 'next/link';
import { ArrowRight, Smartphone, Shield, Phone, Headphones, Cable, Car, Zap, Package } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ProductCard } from '@/components/products/ProductCard';
import type { ListResponse, Category, Product } from '@thuram/types';

export const revalidate = 3600;

const DEFAULT_WHATSAPP = '5511999999999';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api/v1';

const iconMap: Record<string, React.ComponentType<{ className?: string }>> = {
  smartphones: Smartphone,
  iphone: Smartphone,
  celulares: Smartphone,
  capinhas: Shield,
  capas: Shield,
  peliculas: Phone,
  'películas': Phone,
  carregadores: Zap,
  cabos: Cable,
  fones: Headphones,
  headphones: Headphones,
  suportes: Car,
};

const colorMap: Record<string, string> = {
  smartphones: 'text-gold',
  iphone: 'text-gold',
  celulares: 'text-gold',
  capinhas: 'text-blue-400',
  capas: 'text-blue-400',
  peliculas: 'text-cyan-400',
  'películas': 'text-cyan-400',
  carregadores: 'text-yellow-400',
  cabos: 'text-orange-400',
  fones: 'text-purple-400',
  headphones: 'text-purple-400',
  suportes: 'text-emerald-400',
};

const defaultIcons = [Smartphone, Shield, Phone, Zap, Cable, Headphones, Car];
const defaultColors = [
  'text-gold', 'text-blue-400', 'text-cyan-400',
  'text-yellow-400', 'text-orange-400', 'text-purple-400', 'text-emerald-400',
];

async function fetchCategories(): Promise<Category[]> {
  try {
    const res = await fetch(`${API_BASE}/public/categories`, { next: { revalidate: 3600 } });
    if (!res.ok) return [];
    const json: ListResponse<Category> = await res.json();
    return json.data || [];
  } catch {
    return [];
  }
}

async function fetchFeaturedProducts(): Promise<Product[]> {
  try {
    const res = await fetch(
      `${API_BASE}/public/products?featured=true&per_page=8&status=published`,
      { next: { revalidate: 3600 } }
    );
    if (!res.ok) return [];
    const json: ListResponse<Product> = await res.json();
    return json.data || [];
  } catch {
    return [];
  }
}

export default async function HomePage() {
  const categories = await fetchCategories();
  const products = await fetchFeaturedProducts();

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
              <a href={`https://wa.me/${DEFAULT_WHATSAPP}`} target="_blank" rel="noopener noreferrer">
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
      {categories.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 py-16">
          <h2 className="text-2xl font-bold mb-8">
            <span className="gradient-text">Categorias</span>
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7 gap-4">
            {categories.map((cat, i) => {
              const slug = cat.slug?.toLowerCase() || '';
              const Icon = iconMap[slug] || defaultIcons[i % defaultIcons.length];
              const color = colorMap[slug] || defaultColors[i % defaultColors.length];
              return (
                <Link
                  key={cat.id}
                  href={`/produtos?category=${cat.slug}`}
                  className="card-premium p-6 flex flex-col items-center gap-3 text-center group"
                >
                  <div className={`h-12 w-12 rounded-2xl bg-surface flex items-center justify-center ${color} group-hover:scale-110 transition-transform`}>
                    <Icon className="h-6 w-6" />
                  </div>
                  <span className="text-sm font-medium text-premium-text group-hover:text-gold transition-colors">
                    {cat.name}
                  </span>
                </Link>
              );
            })}
          </div>
        </section>
      )}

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

        {products.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        ) : (
          <div className="card-premium p-12 text-center">
            <Package className="h-12 w-12 text-gold/20 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-premium-text mb-2">
              Produtos em destaque em breve
            </h3>
            <p className="text-premium-muted text-sm">
              Nossos melhores produtos estarão disponíveis aqui em breve. Fique ligado!
            </p>
          </div>
        )}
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
          <a href={`https://wa.me/${DEFAULT_WHATSAPP}`} target="_blank" rel="noopener noreferrer">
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
