'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  Smartphone,
  ShieldCheck,
  Truck,
  Store,
  Phone,
  Minus,
  Plus,
  ShoppingCart,
} from 'lucide-react';
import { api } from '@/lib/api';
import { useCartStore } from '@/lib/store';
import { Button } from '@/components/ui/button';
import { formatPrice } from '@/lib/format';
import { JsonLdProduct } from '@/components/seo/JsonLdProduct';
import { JsonLdBreadcrumb } from '@/components/seo/JsonLdBreadcrumb';
import type { ApiResponse, Product, Cart } from '@thuram/types';

export default function ProductDetailPage({
  params,
}: {
  params: { slug: string };
}) {
  const [quantity, setQuantity] = useState(1);
  const [selectedVariant, setSelectedVariant] = useState<string | null>(null);
  const [addingToCart, setAddingToCart] = useState(false);
  const [addedFeedback, setAddedFeedback] = useState(false);
  const { cartId, setCartId, setCart, setError } = useCartStore();

  const { data, isLoading } = useQuery<ApiResponse<Product>>({
    queryKey: ['product', params.slug],
    queryFn: () => api.get(`/public/products/${params.slug}`),
  });

  const product = data?.data;

  const handleAddToCart = async () => {
    if (!product?.variants.length) return;

    const variantId = selectedVariant || product.variants[0]?.id;
    if (!variantId) return;

    setAddingToCart(true);
    try {
      let cId = cartId;

      if (!cId) {
        const res = await api.post<ApiResponse<{ id: string }>>('/cart');
        cId = res.data.id;
        setCartId(cId);
      }

      const res = await api.post<ApiResponse<Cart>>(`/cart/${cId}/items`, {
        variant_id: variantId,
        quantity,
      });

      if (res.data) {
        setCart(res.data);
        setAddedFeedback(true);
        setTimeout(() => setAddedFeedback(false), 2000);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao adicionar ao carrinho');
    } finally {
      setAddingToCart(false);
    }
  };

  if (isLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-8">
        <div className="grid md:grid-cols-2 gap-8 animate-pulse">
          <div className="aspect-square bg-surface rounded-3xl" />
          <div className="space-y-4">
            <div className="h-8 bg-surface rounded w-3/4" />
            <div className="h-10 bg-surface rounded w-1/3" />
            <div className="h-24 bg-surface rounded" />
          </div>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20 text-center">
        <Smartphone className="h-16 w-16 text-premium-muted mx-auto mb-4" />
        <h2 className="text-xl font-bold text-premium-text mb-2">
          Produto não encontrado
        </h2>
        <Link href="/produtos" className="text-gold hover:underline">
          Ver todos os produtos
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      {/* SEO Structured Data */}
      <JsonLdProduct product={product} />
      <JsonLdBreadcrumb
        items={[
          { name: 'Início', href: 'https://thuramcell.com.br' },
          { name: 'Produtos', href: 'https://thuramcell.com.br/produtos' },
          ...(product.category
            ? [{ name: product.category.name, href: `https://thuramcell.com.br/produtos?categoria=${product.category.slug}` }]
            : []),
          { name: product.name, href: `https://thuramcell.com.br/produtos/${product.slug}` },
        ]}
      />

      <div className="grid md:grid-cols-2 gap-8 lg:gap-12">
        {/* Image Gallery */}
        <div className="space-y-4">
          <div className="aspect-square bg-gradient-to-br from-surface to-surface-dark rounded-3xl border border-border flex items-center justify-center">
            {product.images.length > 0 ? (
              <img
                src={product.images[0].url}
                alt={product.images[0].alt_text || product.name}
                className="w-full h-full object-contain rounded-3xl"
              />
            ) : (
              <div className="text-center">
                <Smartphone className="h-24 w-24 text-gold/30 mx-auto" />
                <p className="text-premium-muted text-sm mt-4">Imagem do produto</p>
              </div>
            )}
          </div>

          {product.images.length > 1 && (
            <div className="flex gap-2">
              {product.images.map((img) => (
                <div
                  key={img.id}
                  className="h-20 w-20 rounded-xl bg-surface border border-border overflow-hidden"
                >
                  <img
                    src={img.url}
                    alt={img.alt_text || product.name}
                    className="h-full w-full object-cover"
                  />
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Product Info */}
        <div>
          {/* Brand */}
          {product.brand && (
            <span className="text-sm text-gold font-medium">{product.brand.name}</span>
          )}

          <h1 className="text-2xl md:text-3xl font-bold mt-1 mb-4">{product.name}</h1>

          {/* Price */}
          <div className="mb-6">
            {product.min_promotional_price ? (
              <>
                <div className="flex items-baseline gap-3">
                  <span className="text-4xl font-bold text-gold">
                    {formatPrice(product.min_promotional_price)}
                  </span>
                  <span className="text-lg text-premium-muted line-through">
                    {formatPrice(product.min_price)}
                  </span>
                </div>
                <span className="badge-success mt-1 inline-block">Em oferta</span>
              </>
            ) : (
              <span className="text-4xl font-bold text-gold">
                {formatPrice(product.min_price)}
              </span>
            )}
            <p className="text-sm text-premium-muted mt-1">
              ou em até 12x no cartão
            </p>
          </div>

          {/* Variants */}
          {product.variants.length > 0 && (
            <div className="mb-6">
              <h3 className="text-sm font-semibold text-premium-text mb-3">Variações</h3>
              <div className="flex flex-wrap gap-2">
                {product.variants.map((variant) => (
                  <button
                    key={variant.id}
                    onClick={() => setSelectedVariant(variant.id)}
                    aria-pressed={(selectedVariant || product.variants[0]?.id) === variant.id}
                    aria-label={`Variação: ${variant.name || variant.color || variant.sku}`}
                    className={`px-4 py-2 rounded-xl text-sm border transition-all ${
                      (selectedVariant || product.variants[0]?.id) === variant.id
                        ? 'border-gold bg-gold/10 text-gold'
                        : 'border-border text-premium-muted hover:border-gold/50'
                    }`}
                  >
                    {variant.name || variant.color || variant.sku}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Quantity + Add to Cart */}
          <div className="flex items-center gap-4 mb-6">
            <div className="flex items-center border border-border rounded-xl">
              <button
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="p-3 text-premium-muted hover:text-premium-text transition-colors"
                aria-label="Diminuir quantidade"
              >
                <Minus className="h-4 w-4" aria-hidden="true" />
              </button>
              <span className="px-4 font-medium text-premium-text" aria-live="polite">{quantity}</span>
              <button
                onClick={() => setQuantity((q) => q + 1)}
                className="p-3 text-premium-muted hover:text-premium-text transition-colors"
                aria-label="Aumentar quantidade"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <Button
              onClick={handleAddToCart}
              size="lg"
              className="flex-1"
              disabled={!product.variants.length || product.total_stock === 0 || addingToCart}
            >
              <ShoppingCart className="h-5 w-5" aria-hidden="true" />
              {addingToCart
                ? 'Adicionando...'
                : addedFeedback
                ? 'Adicionado! ✓'
                : product.total_stock === 0
                ? 'Indisponível'
                : 'Adicionar ao Carrinho'}
            </Button>
          </div>

          {/* WhatsApp CTA */}
          <a
            href={`https://wa.me/5511999999999?text=Olá! Tenho interesse no produto: ${product.name}`}
            target="_blank"
            rel="noopener noreferrer"
            className="block w-full mb-6"
          >
            <Button variant="whatsapp" size="lg" className="w-full">
              <Phone className="h-5 w-5" />
              Comprar pelo WhatsApp
            </Button>
          </a>

          {/* Benefits */}
          <div className="grid grid-cols-2 gap-3">
            {[
              { icon: Truck, text: 'Entrega Rápida' },
              { icon: Store, text: 'Retirada na Loja' },
              { icon: ShieldCheck, text: product.warranty || 'Garantia' },
              { icon: Phone, text: 'Suporte WhatsApp' },
            ].map(({ icon: Icon, text }) => (
              <div key={text} className="flex items-center gap-2 p-3 bg-surface rounded-xl border border-border">
                <Icon className="h-4 w-4 text-gold shrink-0" />
                <span className="text-xs text-premium-muted">{text}</span>
              </div>
            ))}
          </div>

          {/* Stock */}
          <div className="mt-4">
            {product.total_stock > 10 && (
              <span className="badge-success">Em estoque</span>
            )}
            {product.total_stock > 0 && product.total_stock <= 10 && (
              <span className="badge-warning">
                Apenas {product.total_stock} unidades
              </span>
            )}
            {product.total_stock === 0 && (
              <span className="badge-danger">Fora de estoque</span>
            )}
          </div>
        </div>
      </div>

      {/* Description / Specs */}
      {product.description && (
        <div className="mt-12 card-premium p-6">
          <h2 className="text-xl font-bold mb-4">Descrição</h2>
          <div className="text-premium-muted leading-relaxed whitespace-pre-wrap">
            {product.description}
          </div>
        </div>
      )}
    </div>
  );
}
