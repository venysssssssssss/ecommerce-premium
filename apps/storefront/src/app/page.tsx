import Link from 'next/link';
import { ArrowRight, Package } from 'lucide-react';
import { headers } from 'next/headers';
import { ProductCard } from '@/components/products/ProductCard';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { resolveStoreConfig } from '@/lib/theme';
import { formatPrice } from '@/lib/format';
import type { ListResponse, Category, Product } from '@fastshopping/types';

export const revalidate = 3600;

const API_BASE = process.env.API_INTERNAL_URL || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api/v1';
const DEFAULT_STORE_SLUG = process.env.NEXT_PUBLIC_STORE_SLUG || process.env.STORE_SLUG || 'fast-shopping';

async function fetchCategories(storeSlug: string): Promise<Category[]> {
  try {
    const res = await fetch(`${API_BASE}/public/categories`, {
      headers: { 'X-Store-Slug': storeSlug },
      next: { revalidate: 3600 },
    });
    if (!res.ok) return [];
    const json: ListResponse<Category> = await res.json();
    return json.data || [];
  } catch {
    return [];
  }
}

async function fetchFeaturedProducts(storeSlug: string): Promise<Product[]> {
  try {
    const res = await fetch(
      `${API_BASE}/public/products?featured=true&per_page=8&status=published`,
      { headers: { 'X-Store-Slug': storeSlug }, next: { revalidate: 3600 } }
    );
    if (!res.ok) return [];
    const json: ListResponse<Product> = await res.json();
    return json.data || [];
  } catch {
    return [];
  }
}

async function fetchProductDetail(storeSlug: string, slug: string): Promise<Product | null> {
  try {
    const res = await fetch(`${API_BASE}/public/products/${slug}`, {
      headers: { 'X-Store-Slug': storeSlug },
      next: { revalidate: 3600 },
    });
    if (!res.ok) return null;
    const json: { data: Product } = await res.json();
    return json.data || null;
  } catch {
    return null;
  }
}

export default async function HomePage() {
  const headerList = await headers();
  const host = headerList.get('host') || 'localhost:3000';
  const config = await resolveStoreConfig(host);
  const storeSlug = config.store.slug || DEFAULT_STORE_SLUG;
  const categories = await fetchCategories(storeSlug);
  const products = await fetchFeaturedProducts(storeSlug);
  const whatsapp = config.merch.whatsapp;

  // Proof sheet — destaque da semana com dados reais do produto em destaque.
  // Só afirma o que o cadastro diz; sem células, a faixa não existe.
  const heroProduct = products.length > 0 ? await fetchProductDetail(storeSlug, products[0].slug) : null;
  const proofCells = heroProduct
    ? (
        [
          { label: 'Condição', value: heroProduct.variants?.[0]?.condition === 'seminovo' ? 'Seminovo' : heroProduct.variants?.[0] ? 'Novo' : '' },
          { label: 'Bateria', value: heroProduct.battery_health != null ? `${heroProduct.battery_health}%` : '' },
          { label: 'Garantia', value: heroProduct.warranty || '' },
          { label: 'Nota fiscal', value: heroProduct.invoice_available ? 'Sim' : '' },
          { label: 'Retirada', value: whatsapp.enabled ? 'Na loja' : '' },
        ] as { label: string; value: string }[]
      ).filter((c) => c.value)
    : [];
  const showProofSheet = proofCells.length >= 3;

  return (
    <>
      {/* ── Hero ── */}
      <section className="relative border-b border-hair-strong">
        <div className="wrap py-16 md:py-24 lg:py-32">
          <div className="max-w-3xl">
            <span className="eyebrow block mb-4 reveal reveal-1">
              {config.theme.voice === 'editorial' && 'Curadoria'}
              {config.theme.voice === 'comercial' && 'Destaques'}
              {config.theme.voice === 'industrial' && 'Catálogo'}
            </span>
            <h1 className="display text-5xl md:text-7xl lg:text-8xl text-ink mb-6 reveal reveal-2">
              {config.theme.wordmark}
            </h1>
            <p className="text-lg md:text-xl text-ink-2 max-w-[48ch] leading-relaxed mb-10 reveal reveal-3">
              {config.store.name} — qualidade, garantia e o melhor atendimento.
              Encontre o produto ideal para você.
            </p>
            <div className="flex flex-wrap gap-3 reveal reveal-4">
              <Link
                href="/produtos"
                className="btn-accent inline-flex items-center justify-center gap-2 px-8 py-4 text-[13px]"
              >
                Ver catálogo
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              {whatsapp.enabled && (
                <a
                  href={`https://wa.me/${whatsapp.number.replace(/\D/g, '')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <span className="btn-ghost inline-flex items-center justify-center gap-2 px-8 py-4 text-[13px]">
                    WhatsApp
                  </span>
                </a>
              )}
            </div>
          </div>
        </div>
        {/* Decorative accent line */}
        <div className="hero-rule absolute bottom-0 left-0 w-full h-[3px] bg-accent" />
      </section>

      {/* ── Proof sheet — destaque da semana, dados reais ── */}
      {showProofSheet && heroProduct && (
        <section className="border-b border-hair bg-paper-2">
          <div className="wrap py-8 md:py-10">
            <div className="flex flex-wrap items-baseline justify-between gap-2 mb-5">
              <Link href={`/produtos/${heroProduct.slug}`} className="eyebrow hover:text-accent transition-colors">
                Destaque da semana · {heroProduct.name}
              </Link>
              {heroProduct.min_promotional_price != null && heroProduct.min_promotional_price < heroProduct.min_price ? (
                <span className="mono text-sm text-accent tabular-nums">
                  {formatPrice(heroProduct.min_promotional_price)}
                </span>
              ) : (
                <span className="mono text-sm text-ink tabular-nums">{formatPrice(heroProduct.min_price)}</span>
              )}
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 border-t border-hair-strong">
              {proofCells.map((cell, i) => (
                <div
                  key={cell.label}
                  className={`py-5 pr-6 ${i % 2 === 1 ? 'pl-6' : ''} ${i > 1 ? 'border-t md:border-t-0' : ''} ${i > 0 ? 'md:border-l md:border-hair md:pl-6' : ''}`}
                >
                  <div className="eyebrow mb-1.5">{cell.label}</div>
                  <div className="mono text-xl text-ink">{cell.value}</div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ── Category List ── */}
      {categories.length > 0 && (
        <section className="wrap py-12 md:py-16">
          <SectionHeader
            eyebrow="Categorias"
            title="Navegue por departamento"
          />
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
            {categories.map((cat) => (
              <Link
                key={cat.id}
                href={`/produtos?category=${cat.slug}`}
                className="card-editorial group p-5 flex flex-col items-start gap-2 hover:border-accent transition-colors"
              >
                <span className="micro text-accent group-hover:text-ink transition-colors">
                  {String(cat.id).padStart(2, '0')}
                </span>
                <span className="text-sm font-medium text-ink group-hover:text-accent transition-colors">
                  {cat.name}
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* ── Featured Grid ── */}
      <section className="wrap py-12 md:py-16">
        <div className="flex items-end justify-between mb-8">
          <SectionHeader
            eyebrow="Seleção"
            title="Destaques"
            className="mb-0"
          />
          <Link href="/produtos" className="micro text-accent hover:text-ink transition-colors">
            Ver todos →
          </Link>
        </div>

        {products.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {products.map((product, i) => (
              <ProductCard key={product.id} product={product} priority={i < 4} />
            ))}
          </div>
        ) : (
          <div className="card-editorial p-12 text-center">
            <Package className="h-12 w-12 text-mute/30 mx-auto mb-4" />
            <h3 className="display text-lg text-ink mb-2">
              Produtos em breve
            </h3>
            <p className="text-mute text-sm">
              Nossos destaques estarão disponíveis aqui em breve.
            </p>
          </div>
        )}
      </section>

      {/* ── Editorial Band — promessa factual, não slogan vazio ── */}
      <section className="bg-accent text-accent-ink">
        <div className="wrap py-12 md:py-16 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="max-w-lg">
            <span className="font-mono text-[11px] tracking-[0.18em] uppercase opacity-70 block mb-3">
              {config.merch.proof_module === 'battery' && 'Tecnologia verificada'}
              {config.merch.proof_module === 'material' && 'Materiais de qualidade'}
              {config.merch.proof_module === 'ingredient' && 'Ingredientes selecionados'}
            </span>
            <h2 className="display text-3xl md:text-4xl mb-3">
              Garantia, nota fiscal e atendimento humano.
            </h2>
            <p className="text-sm opacity-80 leading-relaxed">
              Cada produto é selecionado e verificado por nossa equipe. Tire dúvidas pelo
              WhatsApp antes de comprar — respondemos como gente, não como robô.
            </p>
          </div>
          <Link
            href="/produtos"
            className="font-mono text-[12px] tracking-[0.1em] uppercase font-semibold border-2 border-current px-8 py-4 hover:bg-accent-ink hover:text-accent transition-[background-color,color]"
          >
            Explorar →
          </Link>
        </div>
      </section>
    </>
  );
}
