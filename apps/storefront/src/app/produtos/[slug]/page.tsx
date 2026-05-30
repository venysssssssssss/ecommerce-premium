'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Smartphone,
  ShieldCheck,
  Truck,
  Store,
  Phone,
  Minus,
  Plus,
  ShoppingCart,
  Star,
  MessageSquare,
} from 'lucide-react';
import { api } from '@/lib/api';
import { useCartStore } from '@/lib/store';
import { Button } from '@/components/ui/button';
import { formatPrice } from '@/lib/format';
import { JsonLdProduct } from '@/components/seo/JsonLdProduct';
import { JsonLdBreadcrumb } from '@/components/seo/JsonLdBreadcrumb';
import { useStoreConfig } from '@/components/layout/Providers';
import type { ApiResponse, Product, Cart, Review } from '@thuram/types';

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
  const config = useStoreConfig();
  const whatsapp = config.merch.whatsapp;

  const { data, isLoading } = useQuery<ApiResponse<Product>>({
    queryKey: ['product', params.slug],
    queryFn: () => api.get(`/public/products/${params.slug}`),
  });

  const product = data?.data;

  const queryClient = useQueryClient();
  const [rating, setRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [reviewSuccess, setReviewSuccess] = useState(false);

  const { data: reviewsData } = useQuery<ApiResponse<Review[]>>({
    queryKey: ['reviews', product?.id],
    queryFn: () => api.get(`/customer/products/${product?.id}/reviews`),
    enabled: !!product?.id,
  });

  const reviews = reviewsData?.data || [];

  const submitReviewMutation = useMutation({
    mutationFn: async () => {
      return api.post(`/customer/products/${product?.id}/reviews`, {
        rating,
        title: reviewTitle,
        comment: reviewComment,
      });
    },
    onSuccess: () => {
      setReviewSuccess(true);
      setReviewTitle('');
      setReviewComment('');
      setRating(5);
      setReviewError(null);
      queryClient.invalidateQueries({ queryKey: ['reviews', product?.id] });
    },
    onError: (err: any) => {
      setReviewError(err.message || 'Erro ao enviar avaliação. Certifique-se de que está autenticado.');
    },
  });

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
      <div className="wrap py-8">
        <div className="grid md:grid-cols-2 gap-8 animate-pulse">
          <div className="aspect-[4/5] bg-card rounded-theme" />
          <div className="space-y-4">
            <div className="h-8 bg-card rounded w-3/4" />
            <div className="h-10 bg-card rounded w-1/3" />
            <div className="h-24 bg-card rounded" />
          </div>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="wrap py-20 text-center">
        <Smartphone className="h-16 w-16 text-mute mx-auto mb-4" />
        <h2 className="display text-xl text-ink mb-2">
          Produto não encontrado
        </h2>
        <Link href="/produtos" className="text-accent hover:underline">
          Ver todos os produtos
        </Link>
      </div>
    );
  }

  const baseUrl = typeof window !== 'undefined' ? window.location.origin : '';

  return (
    <div className="wrap py-8">
      {/* SEO Structured Data */}
      <JsonLdProduct product={product} />
      <JsonLdBreadcrumb
        items={[
          { name: 'Início', href: `${baseUrl}/` },
          { name: 'Produtos', href: `${baseUrl}/produtos` },
          ...(product.category
            ? [{ name: product.category.name, href: `${baseUrl}/produtos?categoria=${product.category.slug}` }]
            : []),
          { name: product.name, href: `${baseUrl}/produtos/${product.slug}` },
        ]}
      />

      <div className="grid md:grid-cols-2 gap-8 lg:gap-12">
        {/* Image Gallery */}
        <div className="space-y-4">
          <div className="aspect-[4/5] bg-paper-2 rounded-theme border border-hair flex items-center justify-center">
            {product.images.length > 0 ? (
              <img
                src={product.images[0].url}
                alt={product.images[0].alt_text || product.name}
                className="w-full h-full object-contain rounded-theme"
              />
            ) : (
              <div className="text-center">
                <Smartphone className="h-24 w-24 text-accent/30 mx-auto" />
                <p className="text-mute text-sm mt-4">Imagem do produto</p>
              </div>
            )}
          </div>

          {product.images.length > 1 && (
            <div className="flex gap-2">
              {product.images.map((img) => (
                <div
                  key={img.id}
                  className="h-20 w-20 rounded-theme bg-card border border-hair overflow-hidden"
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
            <span className="micro text-accent">{product.brand.name}</span>
          )}

          <h1 className="display text-2xl md:text-3xl text-ink mt-1 mb-4">{product.name}</h1>

          {/* Price */}
          <div className="mb-6">
            {product.min_promotional_price ? (
              <>
                <div className="flex items-baseline gap-3">
                  <span className="font-mono text-3xl font-semibold text-accent">
                    {formatPrice(product.min_promotional_price)}
                  </span>
                  <span className="font-mono text-lg text-mute line-through">
                    {formatPrice(product.min_price)}
                  </span>
                </div>
                <span className="badge-success mt-1 inline-block">Em oferta</span>
              </>
            ) : (
              <span className="font-mono text-3xl font-semibold text-ink">
                {formatPrice(product.min_price)}
              </span>
            )}
            <p className="text-sm text-mute mt-1">
              ou em até 12x no cartão
            </p>
          </div>

          {/* Variants */}
          {product.variants.length > 0 && (
            <div className="mb-6">
              <h3 className="eyebrow mb-3">Variações</h3>
              <div className="flex flex-wrap gap-2">
                {product.variants.map((variant) => (
                  <button
                    key={variant.id}
                    onClick={() => setSelectedVariant(variant.id)}
                    aria-pressed={(selectedVariant || product.variants[0]?.id) === variant.id}
                    aria-label={`Variação: ${variant.name || variant.color || variant.sku}`}
                    className={`px-4 py-2 rounded-theme text-sm border transition-all ${
                      (selectedVariant || product.variants[0]?.id) === variant.id
                        ? 'border-accent bg-accent/10 text-accent'
                        : 'border-hair text-mute hover:border-accent/50'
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
            <div className="flex items-center border border-hair rounded-theme">
              <button
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="p-3 text-mute hover:text-ink transition-colors"
                aria-label="Diminuir quantidade"
              >
                <Minus className="h-4 w-4" aria-hidden="true" />
              </button>
              <span className="px-4 font-mono font-medium text-ink" aria-live="polite">{quantity}</span>
              <button
                onClick={() => setQuantity((q) => q + 1)}
                className="p-3 text-mute hover:text-ink transition-colors"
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
          {whatsapp.enabled && (
            <a
              href={`https://wa.me/${whatsapp.number.replace(/\D/g, '')}?text=Olá! Tenho interesse no produto: ${product.name}`}
              target="_blank"
              rel="noopener noreferrer"
              className="block w-full mb-6"
            >
              <Button variant="whatsapp" size="lg" className="w-full">
                <Phone className="h-5 w-5" />
                Comprar pelo WhatsApp
              </Button>
            </a>
          )}

          {/* Benefits */}
          <div className="grid grid-cols-2 gap-3">
            {[
              { icon: Truck, text: 'Entrega Rápida' },
              { icon: Store, text: 'Retirada na Loja' },
              { icon: ShieldCheck, text: product.warranty || 'Garantia' },
              { icon: Phone, text: 'Suporte WhatsApp' },
            ].map(({ icon: Icon, text }) => (
              <div key={text} className="flex items-center gap-2 p-3 bg-card rounded-theme border border-hair">
                <Icon className="h-4 w-4 text-accent shrink-0" />
                <span className="text-xs text-mute">{text}</span>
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
        <div className="mt-12 card-editorial p-6">
          <h2 className="display text-xl text-ink mb-4">Descrição</h2>
          <div className="text-mute leading-relaxed whitespace-pre-wrap">
            {product.description}
          </div>
        </div>
      )}

      {/* Reviews Section */}
      <div className="mt-12 grid md:grid-cols-3 gap-8">
        {/* Reviews List (2/3 width) */}
        <div className="md:col-span-2 space-y-6">
          <h2 className="display text-xl text-ink flex items-center gap-2">
            <MessageSquare className="h-5 w-5 text-accent" />
            Avaliações do Produto
          </h2>

          {reviews.length === 0 ? (
            <div className="card-editorial p-8 text-center text-mute">
              Nenhuma avaliação para este produto ainda. Seja o primeiro a avaliar!
            </div>
          ) : (
            <div className="space-y-4">
              {reviews.map((rev: any) => (
                <div key={rev.id} className="card-editorial p-5 border-l-4 border-l-accent">
                  <div className="flex justify-between items-start gap-4">
                    <div>
                      <h4 className="font-semibold text-ink text-sm">
                        {rev.title || 'Avaliação sem título'}
                      </h4>
                      <p className="text-xs text-mute">Por {rev.user_name || 'Cliente'}</p>
                    </div>
                    <div className="flex gap-0.5">
                      {Array.from({ length: 5 }).map((_, idx) => (
                        <Star
                          key={idx}
                          className={`h-3.5 w-3.5 ${
                            idx < rev.rating ? 'fill-accent text-accent' : 'text-mute'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                  {rev.comment && (
                    <p className="text-xs text-mute mt-3 leading-relaxed">
                      {rev.comment}
                    </p>
                  )}
                  <p className="text-[10px] text-mute mt-2 text-right">
                    {new Date(rev.created_at).toLocaleDateString('pt-BR')}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Submit Review Form (1/3 width) */}
        <div>
          <div className="card-editorial p-6 sticky top-6">
            <h3 className="display text-lg text-ink mb-4">Deixe sua Avaliação</h3>

            {reviewSuccess ? (
              <div className="p-4 bg-accent/10 border border-accent/20 text-accent text-xs rounded-theme text-center">
                Sua avaliação foi enviada com sucesso e está aguardando moderação!
                <Button
                  className="mt-3 w-full"
                  size="sm"
                  onClick={() => setReviewSuccess(false)}
                >
                  Avaliar Novamente
                </Button>
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  submitReviewMutation.mutate();
                }}
                className="space-y-4"
              >
                <div>
                  <label className="block text-xs text-mute mb-1">Nota</label>
                  <div className="flex gap-1">
                    {Array.from({ length: 5 }).map((_, idx) => {
                      const starVal = idx + 1;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setRating(starVal)}
                          className="focus:outline-none"
                        >
                          <Star
                            className={`h-6 w-6 transition-all ${
                              starVal <= rating
                                ? 'fill-accent text-accent scale-110'
                                : 'text-mute hover:text-accent/50'
                            }`}
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label htmlFor="review-title" className="sr-only">Título</label>
                  <input
                    id="review-title"
                    type="text"
                    placeholder="Título da avaliação"
                    value={reviewTitle}
                    onChange={(e) => setReviewTitle(e.target.value)}
                    className="input-editorial w-full text-xs"
                    required
                  />
                </div>

                <div>
                  <label htmlFor="review-comment" className="sr-only">Comentário</label>
                  <textarea
                    id="review-comment"
                    placeholder="Escreva seu comentário..."
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    rows={4}
                    className="input-editorial w-full text-xs resize-none"
                  />
                </div>

                {reviewError && (
                  <p className="text-xs text-danger">{reviewError}</p>
                )}

                <Button
                  type="submit"
                  className="w-full"
                  disabled={submitReviewMutation.isPending}
                >
                  {submitReviewMutation.isPending ? 'Enviando...' : 'Enviar Avaliação'}
                </Button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
