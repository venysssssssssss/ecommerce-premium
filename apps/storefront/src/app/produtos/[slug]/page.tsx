'use client';

import { useState, useMemo, useEffect, useRef } from 'react';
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
  Loader2,
} from 'lucide-react';
import { api } from '@/lib/api';
import { useCartStore } from '@/lib/store';
import { Button } from '@/components/ui/button';
import { formatPrice, formatDateBR } from '@/lib/format';
import { buildProductWhatsAppMessage, createWhatsAppUrl } from '@/lib/whatsapp';
import { JsonLdProduct } from '@/components/seo/JsonLdProduct';
import { JsonLdBreadcrumb } from '@/components/seo/JsonLdBreadcrumb';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { ProductGallery } from '@/components/products/ProductGallery';
import { RelatedProducts } from '@/components/products/RelatedProducts';
import { WishlistButton } from '@/components/products/WishlistButton';
import { useStoreConfig } from '@/components/layout/Providers';
import type { ApiResponse, Product, ProductVariant, Cart, Review } from '@fastshopping/types';

type TabId = 'descricao' | 'especificacoes' | 'avaliacoes';

export default function ProductDetailPage({
  params,
}: {
  params: { slug: string };
}) {
  const [quantity, setQuantity] = useState(1);
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(null);
  const [addingToCart, setAddingToCart] = useState(false);
  const [addedFeedback, setAddedFeedback] = useState(false);
  const [activeTab, setActiveTab] = useState<TabId>('descricao');
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [now, setNow] = useState<number | null>(null);
  const { cartId, setCartId, setCart, setError } = useCartStore();
  const config = useStoreConfig();
  const whatsapp = config.merch.whatsapp;

  const { data, isLoading } = useQuery<ApiResponse<Product>>({
    queryKey: ['product', params.slug],
    queryFn: () => api.get(`/public/products/${params.slug}`),
  });

  const product = data?.data;

  // Resolve the active variant → drives price + SKU display.
  const activeVariant: ProductVariant | undefined = useMemo(() => {
    if (!product?.variants.length) return undefined;
    return product.variants.find((v) => v.id === selectedVariantId) || product.variants[0];
  }, [product, selectedVariantId]);

  const displayPrice = activeVariant?.price ?? product?.min_price ?? 0;
  const displayPromo = activeVariant?.promotional_price ?? product?.min_promotional_price ?? null;
  const hasPromo = displayPromo != null && displayPromo < displayPrice;
  const flashPix = product?.flash_pix ?? null;
  const flashPixRemainingMs =
    flashPix && now !== null ? new Date(flashPix.ends_at).getTime() - now : 0;
  const flashPixMinutes = Math.max(0, Math.floor(flashPixRemainingMs / 60000));

  useEffect(() => {
    if (!flashPix) return;
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [flashPix]);

  // ---- Reviews ----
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
  const avgRating =
    reviews.length > 0
      ? reviews.reduce((s, r: any) => s + (r.rating || 0), 0) / reviews.length
      : 0;

  const submitReviewMutation = useMutation({
    mutationFn: async () =>
      api.post(`/customer/products/${product?.id}/reviews`, {
        rating,
        title: reviewTitle,
        comment: reviewComment,
      }),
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

  // ---- Shipping estimate (CEP no buy box) ----
  const [zip, setZip] = useState('');
  const [shipResult, setShipResult] = useState<{ city: string; uf: string } | null>(null);
  const [shipLoading, setShipLoading] = useState(false);
  const [shipError, setShipError] = useState<string | null>(null);

  const estimateShipping = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = zip.replace(/\D/g, '');
    if (clean.length !== 8) {
      setShipError('CEP inválido (8 dígitos)');
      setShipResult(null);
      return;
    }
    setShipLoading(true);
    setShipError(null);
    try {
      const res = await fetch(`https://viacep.com.br/ws/${clean}/json/`);
      const d = await res.json();
      if (d.erro) {
        setShipError('CEP não encontrado');
        setShipResult(null);
      } else {
        setShipResult({ city: d.localidade, uf: d.uf });
      }
    } catch {
      setShipError('Erro ao consultar o CEP');
      setShipResult(null);
    } finally {
      setShipLoading(false);
    }
  };

  const handleAddToCart = async () => {
    const variantId = activeVariant?.id;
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
        <h2 className="display text-xl text-ink mb-2">Produto não encontrado</h2>
        <Link href="/produtos" className="text-accent hover:underline">
          Ver todos os produtos
        </Link>
      </div>
    );
  }

  const baseUrl = typeof window !== 'undefined' ? window.location.origin : '';
  const maxQuantity = product.total_stock > 0 ? product.total_stock : 1;
  const productWhatsAppUrl = whatsapp.enabled
    ? createWhatsAppUrl(
        whatsapp.number,
        buildProductWhatsAppMessage({
          storeName: config.store.name,
          productName: product.name,
          productUrl: `${baseUrl}/produtos/${product.slug}?source=whatsapp`,
          price: displayPromo ?? displayPrice,
        })
      )
    : null;

  // Spec rows — only those with a value render.
  const specs: { label: string; value: React.ReactNode }[] = [
    { label: 'Marca', value: product.brand?.name },
    { label: 'Categoria', value: product.category?.name },
    { label: 'SKU', value: activeVariant?.sku },
    { label: 'Cor', value: activeVariant?.color },
    { label: 'Armazenamento', value: activeVariant?.storage },
    { label: 'Memória RAM', value: activeVariant?.ram },
    { label: 'Condição', value: activeVariant?.condition },
    {
      label: 'Peso',
      value: activeVariant?.weight_grams ? `${activeVariant.weight_grams} g` : null,
    },
    { label: 'Modelo compatível', value: product.model_compatible },
    { label: 'Material', value: product.material },
    { label: 'Proteção', value: product.protection_type },
    { label: 'Borda reforçada', value: product.reinforced_edge ? 'Sim' : null },
    {
      label: 'Saúde da bateria',
      value: product.battery_health ? `${product.battery_health}%` : null,
    },
    { label: 'Garantia', value: product.warranty },
    { label: 'Acessórios', value: product.accessories_included },
    { label: 'Nota fiscal', value: product.invoice_available ? 'Disponível' : null },
  ].filter((s) => s.value);

  // Proof rows — the buy-deciding facts, sourced only from product truth.
  const conditionLabel =
    activeVariant?.condition === 'seminovo'
      ? 'Seminovo'
      : activeVariant
        ? 'Novo'
        : null;
  const proofRows: [string, React.ReactNode][] = (
    [
      ['Condição', conditionLabel],
      ['Bateria', product.battery_health != null ? `${product.battery_health}% de saúde` : null],
      ['Garantia', product.warranty || null],
      ['Nota fiscal', product.invoice_available ? 'Sim — disponível' : null],
      ['Acessórios', product.accessories_included || null],
    ] as [string, React.ReactNode][]
  ).filter((row) => row[1]);

  const TABS: { id: TabId; label: string }[] = [
    { id: 'descricao', label: 'Descrição' },
    { id: 'especificacoes', label: 'Especificações' },
    { id: 'avaliacoes', label: `Avaliações${reviews.length ? ` (${reviews.length})` : ''}` },
  ];

  return (
    <div className="wrap py-8">
      {/* SEO Structured Data */}
      <JsonLdProduct product={product} />
      <JsonLdBreadcrumb
        items={[
          { name: 'Início', href: `${baseUrl}/` },
          { name: 'Produtos', href: `${baseUrl}/produtos` },
          ...(product.category
            ? [{ name: product.category.name, href: `${baseUrl}/produtos?category=${product.category.slug}` }]
            : []),
          { name: product.name, href: `${baseUrl}/produtos/${product.slug}` },
        ]}
      />

      {/* Visible breadcrumbs */}
      <Breadcrumbs
        className="mb-6"
        items={[
          { name: 'Início', href: '/' },
          { name: 'Produtos', href: '/produtos' },
          ...(product.category
            ? [{ name: product.category.name, href: `/produtos?category=${product.category.slug}` }]
            : []),
          { name: product.name },
        ]}
      />

      <div className="grid md:grid-cols-2 gap-8 lg:gap-12">
        {/* Gallery */}
        <ProductGallery images={product.images} productName={product.name} />

        {/* Product Info — sticky buy box on desktop */}
        <div className="md:sticky md:top-24 md:self-start">
          {product.brand && <span className="micro text-accent">{product.brand.name}</span>}

          <h1 className="display text-2xl md:text-3xl text-ink mt-1 mb-3">{product.name}</h1>

          {/* Rating summary */}
          {reviews.length > 0 && (
            <button
              type="button"
              onClick={() => setActiveTab('avaliacoes')}
              className="flex items-center gap-2 mb-4 text-sm text-mute hover:text-ink transition-colors"
            >
              <span className="flex gap-0.5">
                {Array.from({ length: 5 }).map((_, idx) => (
                  <Star
                    key={idx}
                    aria-hidden="true"
                    className={`h-4 w-4 ${idx < Math.round(avgRating) ? 'fill-accent text-accent' : 'text-mute/40'}`}
                  />
                ))}
              </span>
              <span className="font-mono">
                {avgRating.toFixed(1)} · {reviews.length} {reviews.length === 1 ? 'avaliação' : 'avaliações'}
              </span>
            </button>
          )}

          {/* Price — honest: à vista + Pix quando existe campanha real */}
          <div className="mb-6 pt-2 border-t border-hair-strong">
            {hasPromo ? (
              <div className="flex flex-wrap items-baseline gap-3">
                <span className="font-mono text-3xl font-semibold text-accent tabular-nums">
                  {formatPrice(displayPromo!)}
                </span>
                <span className="font-mono text-lg text-mute line-through tabular-nums">
                  {formatPrice(displayPrice)}
                </span>
                <span className="badge-success">Em oferta</span>
              </div>
            ) : (
              <span className="font-mono text-3xl font-semibold text-ink tabular-nums">
                {formatPrice(displayPrice)}
              </span>
            )}
            <p className="text-sm text-mute mt-1">
              {flashPix ? 'Preço no cartão ou boleto · veja o Pix abaixo' : 'Preço à vista'}
            </p>
            {flashPix && flashPixRemainingMs > 0 && (
              <div className="mt-3 rounded-theme border border-accent/30 bg-accent/5 p-3">
                <span className="badge-accent inline-block mb-1">Pix Relâmpago -{flashPix.discount_percent}%</span>
                <p className="text-sm text-ink font-mono tabular-nums">
                  No Pix: <strong>{formatPrice(flashPix.discounted_price)}</strong>
                </p>
                <p className="text-xs text-mute">
                  Termina em {flashPixMinutes} min. Desconto aplicado no checkout Pix.
                </p>
              </div>
            )}
          </div>

          {/* Proof — a informação que decide a compra, acima da dobra.
              Só afirma o que o cadastro do produto de fato diz. */}
          {proofRows.length > 0 && (
            <div className="mb-6 border-t border-hair-strong">
              {proofRows.map(([label, value]) => (
                <div
                  key={label}
                  className="grid grid-cols-[110px_1fr] gap-3 py-2.5 border-b border-hair text-sm"
                >
                  <span className="micro text-mute pt-0.5">{label}</span>
                  <span className="text-ink font-medium">{value}</span>
                </div>
              ))}
            </div>
          )}

          {/* Variants */}
          {product.variants.length > 1 && (
            <div className="mb-6">
              <h3 className="eyebrow mb-3">Variações</h3>
              <div className="flex flex-wrap gap-2">
                {product.variants.map((variant) => (
                  <button
                    key={variant.id}
                    onClick={() => setSelectedVariantId(variant.id)}
                    aria-pressed={activeVariant?.id === variant.id}
                    aria-label={`Variação: ${variant.name || variant.color || variant.sku}`}
                    className={`px-4 py-2 rounded-theme text-sm border transition-colors ${
                      activeVariant?.id === variant.id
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
                onClick={() => setQuantity((q) => Math.min(maxQuantity, q + 1))}
                disabled={quantity >= maxQuantity}
                className="p-3 text-mute hover:text-ink transition-colors disabled:opacity-40 disabled:hover:text-mute disabled:cursor-not-allowed"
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
                ? 'Adicionando…'
                : addedFeedback
                ? 'Adicionado! ✓'
                : product.total_stock === 0
                ? 'Indisponível'
                : 'Adicionar ao Carrinho'}
            </Button>
          </div>
          {/* Async add-to-cart feedback for assistive tech. Worded to avoid
              repeating the visible label's "adicionado", which would make
              getByText(/adicionado/i) resolve to two elements. */}
          <div aria-live="polite" className="sr-only">
            {addedFeedback ? 'Produto salvo na sua sacola.' : ''}
          </div>

          {/* Wishlist */}
          <div className="mb-6">
            <WishlistButton
              variant="full"
              item={{
                id: product.id,
                slug: product.slug,
                name: product.name,
                price: displayPromo ?? displayPrice,
                image_url: product.images?.[0]?.url,
              }}
            />
          </div>

          {/* WhatsApp CTA */}
          {productWhatsAppUrl && (
            <a
              href={productWhatsAppUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="bg-whatsapp text-white font-mono text-xs tracking-wider uppercase font-semibold hover:bg-whatsapp-press hover:shadow-lg hover:shadow-whatsapp/20 transition-colors flex items-center justify-center gap-2 w-full mb-6 px-6 py-4 rounded-theme"
            >
              <Phone className="h-5 w-5" aria-hidden="true" />
              Comprar pelo WhatsApp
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
            {product.total_stock > 10 && <span className="badge-success">Em estoque</span>}
            {product.total_stock > 0 && product.total_stock <= 10 && (
              <span className="badge-warning">Apenas {product.total_stock} unidades</span>
            )}
            {product.total_stock === 0 && <span className="badge-danger">Fora de estoque</span>}
          </div>

          {/* Entrega — CEP direto no buy box, sem números inventados */}
          <div className="mt-6 border-t border-hair-strong pt-5">
            <div className="flex items-center gap-2 mb-3">
              <Truck className="h-4 w-4 text-accent" aria-hidden="true" />
              <span className="text-sm font-medium text-ink">Entrega e retirada</span>
            </div>
            <div className="flex items-center justify-between gap-3 py-2 border-b border-hair">
              <span className="flex items-center gap-2 text-sm text-ink">
                <Store className="h-4 w-4 text-accent shrink-0" aria-hidden="true" />
                Retirada na loja
              </span>
              <span className="micro text-accent">Grátis</span>
            </div>
            <form onSubmit={estimateShipping} className="flex gap-2 mt-3">
              <label htmlFor="pdp-cep" className="sr-only">CEP de destino</label>
              <input
                id="pdp-cep"
                value={zip}
                onChange={(e) => setZip(e.target.value)}
                placeholder="Calcule a entrega — 00000-000"
                className="input-editorial flex-1 text-sm font-mono"
                inputMode="numeric"
                autoComplete="postal-code"
              />
              <Button type="submit" variant="ghost" size="sm" disabled={shipLoading}>
                {shipLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Calcular'}
              </Button>
            </form>
            {shipError && <p className="text-xs text-alert mt-2 font-mono">{shipError}</p>}
            {shipResult && (
              <div className="mt-3 rounded-theme border border-hair bg-card p-3">
                <p className="text-sm text-ink">
                  Entregamos em <strong>{shipResult.city} / {shipResult.uf}</strong>.
                </p>
                <p className="text-xs text-mute mt-1">
                  O valor exato do frete e o prazo aparecem no checkout, antes do pagamento.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── Tabbed content ── */}
      <div className="mt-12">
        <div
          className="flex gap-1 border-b border-hair overflow-x-auto"
          role="tablist"
          onKeyDown={(e) => {
            if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
            e.preventDefault();
            const currentIdx = TABS.findIndex((t) => t.id === activeTab);
            const delta = e.key === 'ArrowRight' ? 1 : -1;
            const nextIdx = (currentIdx + delta + TABS.length) % TABS.length;
            setActiveTab(TABS[nextIdx].id);
            tabRefs.current[nextIdx]?.focus();
          }}
        >
          {TABS.map((tab, i) => (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[i] = el;
              }}
              id={`tab-${tab.id}`}
              role="tab"
              aria-selected={activeTab === tab.id}
              aria-controls={`panel-${tab.id}`}
              tabIndex={activeTab === tab.id ? 0 : -1}
              onClick={() => setActiveTab(tab.id)}
              className={`shrink-0 px-5 py-3 micro transition-colors border-b-2 -mb-px ${
                activeTab === tab.id
                  ? 'border-accent text-accent'
                  : 'border-transparent text-mute hover:text-ink'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="py-8" role="tabpanel" id={`panel-${activeTab}`}>
          {/* Descrição */}
          {activeTab === 'descricao' && (
            <div className="text-mute leading-relaxed whitespace-pre-wrap max-w-3xl">
              {product.description || product.short_description || 'Sem descrição disponível para este produto.'}
            </div>
          )}

          {/* Especificações */}
          {activeTab === 'especificacoes' && (
            specs.length > 0 ? (
              <dl className="max-w-2xl divide-y divide-hair border border-hair rounded-theme overflow-hidden">
                {specs.map((s) => (
                  <div key={s.label} className="grid grid-cols-[40%_60%] sm:grid-cols-[30%_70%]">
                    <dt className="px-4 py-3 text-xs micro text-mute bg-card">{s.label}</dt>
                    <dd className="px-4 py-3 text-sm text-ink">{s.value}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="text-mute text-sm">Especificações não informadas.</p>
            )
          )}

          {/* Avaliações */}
          {activeTab === 'avaliacoes' && (
            <div className="grid md:grid-cols-3 gap-8">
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
                      <div key={rev.id} className="card-editorial p-5">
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
                                aria-hidden="true"
                                className={`h-3.5 w-3.5 ${idx < rev.rating ? 'fill-accent text-accent' : 'text-mute'}`}
                              />
                            ))}
                          </div>
                        </div>
                        {rev.comment && (
                          <p className="text-xs text-mute mt-3 leading-relaxed">{rev.comment}</p>
                        )}
                        <p className="text-[10px] text-mute mt-2 text-right">
                          {formatDateBR(rev.created_at)}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Submit Review */}
              <div>
                <div className="card-editorial p-6 sticky top-6">
                  <h3 className="display text-lg text-ink mb-4">Deixe sua Avaliação</h3>
                  {reviewSuccess ? (
                    <div className="p-4 bg-accent/10 border border-accent/20 text-accent text-xs rounded-theme text-center">
                      Sua avaliação foi enviada com sucesso e está aguardando moderação!
                      <Button className="mt-3 w-full" size="sm" onClick={() => setReviewSuccess(false)}>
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
                                aria-label={`${starVal} ${starVal === 1 ? 'estrela' : 'estrelas'}`}
                                className="p-2 -m-2"
                              >
                                <Star
                                  className={`h-6 w-6 transition-[transform,color] duration-150 ${
                                    starVal <= rating ? 'fill-accent text-accent scale-110' : 'text-mute hover:text-accent/50'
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
                          placeholder="Escreva seu comentário…"
                          value={reviewComment}
                          onChange={(e) => setReviewComment(e.target.value)}
                          rows={4}
                          className="input-editorial w-full text-xs resize-none"
                        />
                      </div>
                      {reviewError && <p className="text-xs text-danger">{reviewError}</p>}
                      <Button type="submit" className="w-full" disabled={submitReviewMutation.isPending}>
                        {submitReviewMutation.isPending ? 'Enviando…' : 'Enviar Avaliação'}
                      </Button>
                    </form>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Related products */}
      <RelatedProducts categorySlug={product.category?.slug} excludeId={product.id} />
    </div>
  );
}
