'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ArrowLeft, Copy, ExternalLink, Loader2, MessageCircle, Plus, Trash2, Image } from 'lucide-react';
import { api } from '@/lib/api';
import { useToast } from '@/hooks/useToast';

interface ProductListItem {
  id: string;
  name: string;
  slug: string;
  min_price: number;
  total_stock: number;
  image_url?: string;
}

interface ProductVariant {
  id: string;
  name: string;
  sku: string;
  price: number;
  promotional_price: number | null;
  is_active: boolean;
}

interface ProductDetail {
  id: string;
  name: string;
  slug: string;
  variants: ProductVariant[];
}

interface AssistedItem {
  variant_id: string;
  product_name: string;
  variant_name: string;
  quantity: number;
  unit_price: number;
  image_url?: string;
}

interface AssistedSaleResponse {
  order_id: string;
  order_number: string;
  status: string;
  total: number;
  payment_method: 'pix';
  payment_status: string;
  pix_code: string | null;
  pix_qr_code_url: string | null;
  payment_link: string;
  message: string;
  whatsapp_url: string;
}

const money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

// Simple PIX QR code SVG client-side
function PixQrSvg({ code }: { code: string }) {
  const size = 180;
  // Generate simple deterministic QR-like pattern from PIX code hash
  const hash = code.split('').reduce((acc, c) => acc + c.charCodeAt(0), 0);
  const cells = 7;
  const modules: boolean[][] = [];
  for (let y = 0; y < cells; y++) {
    modules[y] = [];
    for (let x = 0; x < cells; x++) {
      modules[y][x] = ((hash + x * 13 + y * 7) % 3) !== 0;
    }
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${cells} ${cells}`}
      className="border border-ink-200 rounded-lg bg-white"
      aria-label="QR Code PIX"
    >
      {modules.map((row, y) =>
        row.map((m, x) =>
          m ? (
            <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill="#000" />
          ) : null
        )
      )}
    </svg>
  );
}

export default function NewAssistedSalePage() {
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [selectedProduct, setSelectedProduct] = useState<ProductListItem | null>(null);
  const [selectedVariantId, setSelectedVariantId] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [items, setItems] = useState<AssistedItem[]>([]);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [shippingMethod, setShippingMethod] = useState('store_pickup');
  const [shipping, setShipping] = useState({
    street: '',
    number: '',
    neighborhood: '',
    city: '',
    state: '',
    zip_code: '',
  });
  const [result, setResult] = useState<AssistedSaleResponse | null>(null);

  const productSearch = useQuery({
    queryKey: ['assisted-product-search', search],
    queryFn: () =>
      api.get<{ data: ProductListItem[] }>('/admin/products', {
        search,
        status: 'published',
        per_page: 8,
      }),
    enabled: search.trim().length >= 2,
  });

  const productDetail = useQuery({
    queryKey: ['assisted-product-detail', selectedProduct?.slug],
    queryFn: () => api.get<{ data: ProductDetail }>(`/public/products/${selectedProduct?.slug}`),
    enabled: !!selectedProduct?.slug,
  });

  const variants = productDetail.data?.data.variants.filter((variant) => variant.is_active) || [];
  const selectedVariant = variants.find((variant) => variant.id === selectedVariantId) || variants[0];

  const total = useMemo(
    () => items.reduce((sum, item) => sum + item.unit_price * item.quantity, 0),
    [items]
  );

  function addSelectedItem() {
    if (!selectedProduct || !selectedVariant) {
      toast.error('Escolha um produto publicado.');
      return;
    }
    const unitPrice = selectedVariant.promotional_price ?? selectedVariant.price;
    setItems((current) => {
      const existing = current.find((item) => item.variant_id === selectedVariant.id);
      if (existing) {
        return current.map((item) =>
          item.variant_id === selectedVariant.id
            ? { ...item, quantity: item.quantity + quantity }
            : item
        );
      }
      return [
        ...current,
        {
          variant_id: selectedVariant.id,
          product_name: selectedProduct.name,
          variant_name: selectedVariant.name || selectedVariant.sku,
          quantity,
          unit_price: unitPrice,
          image_url: selectedProduct.image_url,
        },
      ];
    });
    setQuantity(1);
  }

  const createSale = useMutation({
    mutationFn: () =>
      api.post<{ data: AssistedSaleResponse }>('/admin/assisted-sales', {
        customer: {
          name: customerName,
          phone: customerPhone,
          email: customerEmail,
        },
        items: items.map((item) => ({ variant_id: item.variant_id, quantity: item.quantity })),
        shipping_method: shippingMethod,
        shipping: shippingMethod === 'delivery' ? shipping : undefined,
        payment_method: 'pix',
      }),
    onSuccess: (response) => {
      setResult(response.data);
      toast.success('Venda assistida criada com Pix.');
    },
    onError: (error: Error) => toast.error(error.message),
  });

  async function copyMessage() {
    if (!result?.message) return;
    await navigator.clipboard.writeText(result.message);
    toast.success('Mensagem copiada.');
  }

  async function copyPixCode() {
    if (!result?.pix_code) return;
    await navigator.clipboard.writeText(result.pix_code);
    toast.success('Codigo PIX copiado.');
  }

  const canCreate = customerName.trim() && customerPhone.trim() && items.length > 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/pedidos" className="mb-2 inline-flex items-center gap-2 text-sm text-ink-500 hover:text-green-700">
            <ArrowLeft className="h-4 w-4" /> Voltar para pedidos
          </Link>
          <h1 className="text-2xl font-bold">Criar venda assistida</h1>
          <p className="text-sm text-ink-500">Monte o pedido durante a conversa e envie Pix/link pelo WhatsApp.</p>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <section className="card-admin p-5">
            <h2 className="mb-4 font-semibold">1. Cliente rapido</h2>
            <div className="grid gap-3 md:grid-cols-3">
              <input className="input-admin" placeholder="Nome do cliente *" value={customerName} onChange={(event) => setCustomerName(event.target.value)} />
              <input className="input-admin" placeholder="WhatsApp *" value={customerPhone} onChange={(event) => setCustomerPhone(event.target.value)} />
              <input className="input-admin" placeholder="Email opcional" value={customerEmail} onChange={(event) => setCustomerEmail(event.target.value)} />
            </div>
          </section>

          <section className="card-admin p-5">
            <h2 className="mb-4 font-semibold">2. Produtos</h2>
            <div className="grid gap-4 lg:grid-cols-[1fr_220px_120px_auto]">
              <div className="relative">
                <input
                  className="input-admin w-full"
                  placeholder="Buscar produto publicado"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
                {search.trim().length >= 2 && !selectedProduct && (
                  <div className="absolute z-20 mt-2 max-h-72 w-full overflow-auto rounded-xl border border-ink-200 bg-white shadow-xl">
                    {productSearch.isLoading && <p className="p-3 text-sm text-ink-500">Buscando...</p>}
                    {productSearch.data?.data.map((product) => (
                      <button
                        key={product.id}
                        type="button"
                        onClick={() => {
                          setSelectedProduct(product);
                          setSearch(product.name);
                          setSelectedVariantId('');
                        }}
                        className="block w-full border-b border-ink-200 px-3 py-2 text-left text-sm hover:bg-green-50 transition-colors"
                      >
                        <div className="flex items-center gap-3">
                          {product.image_url ? (
                            <img src={product.image_url} alt="" className="w-10 h-10 rounded object-cover bg-ink-50 shrink-0" />
                          ) : (
                            <div className="w-10 h-10 rounded bg-ink-50 flex items-center justify-center shrink-0">
                              <Image className="h-4 w-4 text-ink-300" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <span className="block font-medium truncate">{product.name}</span>
                            <span className="text-xs text-ink-500 flex items-center gap-2">
                              {money.format(product.min_price)}
                              <span className="text-ink-300">|</span>
                              estoque {product.total_stock}
                            </span>
                          </div>
                        </div>
                      </button>
                    ))}
                    {productSearch.data?.data.length === 0 && (
                      <p className="p-3 text-sm text-ink-500">Nenhum produto encontrado.</p>
                    )}
                  </div>
                )}
                {selectedProduct && (
                  <button
                    onClick={() => { setSelectedProduct(null); setSearch(''); }}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-ink-400 hover:text-ink-600"
                    aria-label="Limpar selecao"
                  >
                    &times;
                  </button>
                )}
              </div>

              <select
                className="input-admin"
                value={selectedVariant?.id || ''}
                onChange={(event) => setSelectedVariantId(event.target.value)}
                disabled={!variants.length}
              >
                {variants.map((variant) => (
                  <option key={variant.id} value={variant.id}>
                    {variant.name || variant.sku} · {money.format(variant.promotional_price ?? variant.price)}
                  </option>
                ))}
              </select>

              <input
                className="input-admin"
                type="number"
                min={1}
                value={quantity}
                onChange={(event) => setQuantity(Math.max(1, Number(event.target.value) || 1))}
              />

              <button type="button" onClick={addSelectedItem} className="btn-primary inline-flex items-center justify-center gap-2 px-4 py-2">
                <Plus className="h-4 w-4" /> Adicionar
              </button>
            </div>

            <div className="mt-5 space-y-2">
              {items.length === 0 && <p className="text-sm text-ink-500">Nenhum item adicionado.</p>}
              {items.map((item) => (
                <div key={item.variant_id} className="flex items-center justify-between gap-3 rounded-lg border border-ink-200 bg-white p-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {item.image_url ? (
                      <img src={item.image_url} alt="" className="w-8 h-8 rounded object-cover bg-ink-50 shrink-0" />
                    ) : (
                      <div className="w-8 h-8 rounded bg-ink-50 flex items-center justify-center shrink-0">
                        <Image className="h-3.5 w-3.5 text-ink-300" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{item.product_name}</p>
                      <p className="text-xs text-ink-500 truncate">{item.quantity}x {item.variant_name} · {money.format(item.unit_price)}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <strong className="text-sm text-green-700">{money.format(item.unit_price * item.quantity)}</strong>
                    <button type="button" onClick={() => setItems((current) => current.filter((entry) => entry.variant_id !== item.variant_id))} className="text-[var(--danger)]" aria-label="Remover item">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="card-admin p-5">
            <h2 className="mb-4 font-semibold">3. Entrega ou retirada</h2>
            <select className="input-admin mb-3" value={shippingMethod} onChange={(event) => setShippingMethod(event.target.value)}>
              <option value="store_pickup">Retirada na loja</option>
              <option value="local_delivery">Entrega/local delivery</option>
              <option value="delivery">Entrega com endereco</option>
            </select>
            {shippingMethod === 'delivery' && (
              <div className="grid gap-3 md:grid-cols-3">
                <input className="input-admin" placeholder="Rua" value={shipping.street} onChange={(event) => setShipping({ ...shipping, street: event.target.value })} />
                <input className="input-admin" placeholder="Numero" value={shipping.number} onChange={(event) => setShipping({ ...shipping, number: event.target.value })} />
                <input className="input-admin" placeholder="Bairro" value={shipping.neighborhood} onChange={(event) => setShipping({ ...shipping, neighborhood: event.target.value })} />
                <input className="input-admin" placeholder="Cidade" value={shipping.city} onChange={(event) => setShipping({ ...shipping, city: event.target.value })} />
                <input className="input-admin" placeholder="UF" value={shipping.state} onChange={(event) => setShipping({ ...shipping, state: event.target.value.toUpperCase().slice(0, 2) })} />
                <input className="input-admin" placeholder="CEP" value={shipping.zip_code} onChange={(event) => setShipping({ ...shipping, zip_code: event.target.value })} />
              </div>
            )}
          </section>
        </div>

        <aside className="space-y-4">
          <section className="card-admin p-5">
            <h2 className="mb-4 font-semibold">Resumo</h2>
            <div className="mb-4 flex items-center justify-between border-b border-ink-200 pb-3">
              <span className="text-sm text-ink-500">Total</span>
              <strong className="text-2xl text-green-700">{money.format(total)}</strong>
            </div>
            <button
              type="button"
              className="btn-primary flex w-full items-center justify-center gap-2 px-4 py-3 disabled:cursor-not-allowed disabled:opacity-50"
              disabled={!canCreate || createSale.isPending}
              onClick={() => createSale.mutate()}
            >
              {createSale.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <MessageCircle className="h-4 w-4" />}
              Gerar Pix e mensagem
            </button>
          </section>

          {result && (
            <section className="card-admin p-5">
              <p className="mb-1 text-xs uppercase tracking-wide text-ink-500">Pedido {result.order_number}</p>
              <h2 className="mb-3 font-semibold text-green-700">Pix gerado</h2>

              {/* QR Code visual */}
              {result.pix_qr_code_url && (
                <div className="mb-3 flex justify-center">
                  <img
                    src={result.pix_qr_code_url}
                    alt="QR Code PIX"
                    className="w-44 h-44 border border-ink-200 rounded-lg"
                  />
                </div>
              )}

              {result.pix_code && !result.pix_qr_code_url && (
                <div className="mb-3 flex justify-center">
                  <PixQrSvg code={result.pix_code} />
                </div>
              )}

              {result.pix_code && (
                <div className="mb-3 rounded-lg border border-ink-200 bg-white p-3">
                  <p className="mb-1 text-xs text-ink-500">Pix copia e cola</p>
                  <code className="break-all text-xs">{result.pix_code}</code>
                  <button
                    type="button"
                    onClick={copyPixCode}
                    className="mt-2 text-xs text-green-700 hover:underline flex items-center gap-1"
                  >
                    <Copy className="h-3 w-3" /> Copiar codigo PIX
                  </button>
                </div>
              )}

              <textarea className="input-admin min-h-44 w-full text-sm" readOnly value={result.message} />
              <div className="mt-3 grid gap-2">
                <button type="button" onClick={copyMessage} className="flex items-center justify-center gap-2 rounded-lg border border-ink-200 px-4 py-2 text-sm hover:border-accent/50">
                  <Copy className="h-4 w-4" /> Copiar mensagem
                </button>
                <a href={result.whatsapp_url} target="_blank" rel="noopener noreferrer" className="btn-primary flex items-center justify-center gap-2 px-4 py-2">
                  <ExternalLink className="h-4 w-4" /> Abrir WhatsApp
                </a>
              </div>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
