import {
  OrderStatus,
  PaymentMethod,
  ProductCondition,
  ProductStatus,
  ShippingMethod,
  type Category,
  type CheckoutCompleteResponse,
  type ListResponse,
  type Order,
  type Product,
  type Review,
} from '@fastshopping/types';

interface ProductQuery {
  category?: string;
  search?: string;
  sort?: string;
  featured?: string | boolean;
  page?: string | number;
  per_page?: string | number;
}

interface ZipLookupResult {
  street: string;
  neighborhood: string;
  city: string;
  state: string;
  zip_code: string;
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

const categories: Category[] = [
  {
    id: 'cat-celulares',
    name: 'Celulares',
    slug: 'celulares',
    description: 'iPhones e Androids seminovos com procedência.',
    image_url: undefined,
    parent_id: null,
    sort_order: 1,
    seo_title: 'Celulares seminovos premium',
    seo_description: 'Aparelhos selecionados e testados.',
  },
  {
    id: 'cat-capinhas',
    name: 'Capinhas',
    slug: 'capinhas',
    description: 'Capas premium para proteção e estilo.',
    image_url: undefined,
    parent_id: null,
    sort_order: 2,
    seo_title: 'Capinhas premium',
    seo_description: 'Proteção com acabamento premium.',
  },
  {
    id: 'cat-peliculas',
    name: 'Películas',
    slug: 'peliculas',
    description: 'Películas e proteção de tela.',
    image_url: undefined,
    parent_id: null,
    sort_order: 3,
    seo_title: 'Películas premium',
    seo_description: 'Proteção reforçada para sua tela.',
  },
  {
    id: 'cat-carregadores',
    name: 'Carregadores',
    slug: 'carregadores',
    description: 'Carregamento rápido e seguro.',
    image_url: undefined,
    parent_id: null,
    sort_order: 4,
    seo_title: 'Carregadores e cabos',
    seo_description: 'Carregadores selecionados para uso diário.',
  },
  {
    id: 'cat-fones',
    name: 'Fones',
    slug: 'fones',
    description: 'Áudio premium para o dia a dia.',
    image_url: undefined,
    parent_id: null,
    sort_order: 5,
    seo_title: 'Fones premium',
    seo_description: 'Fones e earbuds para música e chamadas.',
  },
  {
    id: 'cat-suportes',
    name: 'Suportes',
    slug: 'suportes',
    description: 'Acessórios para carro e mesa.',
    image_url: undefined,
    parent_id: null,
    sort_order: 6,
    seo_title: 'Suportes e acessórios',
    seo_description: 'Acessórios para organizar sua rotina mobile.',
  },
];

const appleBrand = {
  id: 'brand-apple',
  name: 'Apple',
  slug: 'apple',
  description: 'Apple seminovos premium.',
  logo_url: undefined,
  is_active: true,
};

const samsungBrand = {
  id: 'brand-samsung',
  name: 'Samsung',
  slug: 'samsung',
  description: 'Galaxy com excelente custo-benefício.',
  logo_url: undefined,
  is_active: true,
};

const jblBrand = {
  id: 'brand-jbl',
  name: 'JBL',
  slug: 'jbl',
  description: 'Áudio portátil e confiável.',
  logo_url: undefined,
  is_active: true,
};

const fastshoppingBrand = {
  id: 'brand-fastshopping',
  name: 'FAST SHOPPING Select',
  slug: 'fastshopping-select',
  description: 'Linha curada da loja para acessórios.',
  logo_url: undefined,
  is_active: true,
};

const [cellphonesCategory, casesCategory, filmCategory, chargersCategory, headphonesCategory, standsCategory] = categories;

const products: Product[] = [
  {
    id: 'product-iphone-15-pro-max',
    name: 'iPhone 15 Pro Max Seminovo',
    slug: 'iphone-15-pro-max-seminovo',
    short_description: 'Titânio natural, bateria excelente e garantia FAST SHOPPING.',
    description:
      'Modelo revisado, com bateria validada, acabamento premium e garantia local. Ideal para quem quer design refinado com performance topo de linha.',
    status: ProductStatus.PUBLISHED,
    is_featured: true,
    tags: ['apple', 'premium', 'seminovo'],
    seo_title: 'iPhone 15 Pro Max seminovo com garantia | FAST SHOPPING',
    seo_description: 'iPhone 15 Pro Max seminovo com garantia, procedência e atendimento premium.',
    og_image_url: 'https://images.unsplash.com/photo-1695048133142-1a20484d2569?auto=format&fit=crop&w=900&q=80',
    warranty: 'Garantia de 90 dias',
    accessories_included: 'Cabo USB-C e chave de chip',
    invoice_available: true,
    battery_health: 92,
    model_compatible: 'Linha iPhone 15',
    material: 'Titânio',
    protection_type: 'Ceramic Shield',
    reinforced_edge: true,
    brand: appleBrand,
    category: cellphonesCategory,
    min_price: 4599,
    min_promotional_price: 4299,
    total_stock: 7,
    variants: [
      {
        id: 'variant-iphone-15-128-natural',
        sku: 'IP15PM-128-NAT',
        name: '128GB Natural Titanium',
        color: 'Natural Titanium',
        storage: '128GB',
        ram: '8GB',
        condition: ProductCondition.SEMINEW,
        price: 4599,
        promotional_price: 4299,
        cost_price: 3800,
        weight_grams: 221,
        is_active: true,
      },
      {
        id: 'variant-iphone-15-256-blue',
        sku: 'IP15PM-256-BLU',
        name: '256GB Blue Titanium',
        color: 'Blue Titanium',
        storage: '256GB',
        ram: '8GB',
        condition: ProductCondition.SEMINEW,
        price: 5099,
        promotional_price: 4799,
        cost_price: 4180,
        weight_grams: 221,
        is_active: true,
      },
    ],
    images: [
      {
        id: 'img-iphone-main',
        url: 'https://images.unsplash.com/photo-1695048133142-1a20484d2569?auto=format&fit=crop&w=900&q=80',
        alt_text: 'iPhone 15 Pro Max em destaque',
        sort_order: 1,
        is_primary: true,
      },
      {
        id: 'img-iphone-side',
        url: 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=900&q=80',
        alt_text: 'Detalhe lateral do iPhone 15 Pro Max',
        sort_order: 2,
        is_primary: false,
      },
    ],
    created_at: '2026-05-10T12:00:00.000Z',
    updated_at: '2026-05-26T12:00:00.000Z',
  },
  {
    id: 'product-galaxy-a55',
    name: 'Galaxy A55 5G Seminovo',
    slug: 'galaxy-a55-5g-seminovo',
    short_description: 'Tela vibrante, ótima câmera e performance equilibrada.',
    description:
      'Galaxy revisado com excelente autonomia, acabamento premium e perfeito para quem quer Android confiável no dia a dia.',
    status: ProductStatus.PUBLISHED,
    is_featured: true,
    tags: ['samsung', 'android', '5g'],
    seo_title: 'Galaxy A55 5G seminovo | FAST SHOPPING',
    seo_description: 'Galaxy A55 5G seminovo revisado com garantia e ótimo custo-benefício.',
    og_image_url: 'https://images.unsplash.com/photo-1610945265064-0e34e5519bbf?auto=format&fit=crop&w=900&q=80',
    warranty: 'Garantia de 90 dias',
    accessories_included: 'Cabo USB-C',
    invoice_available: true,
    battery_health: null,
    model_compatible: 'Galaxy A55',
    material: 'Alumínio e vidro',
    protection_type: 'Gorilla Glass',
    reinforced_edge: true,
    brand: samsungBrand,
    category: cellphonesCategory,
    min_price: 2299,
    min_promotional_price: 2099,
    total_stock: 9,
    variants: [
      {
        id: 'variant-galaxy-a55-128-iceblue',
        sku: 'A55-128-ICE',
        name: '128GB Ice Blue',
        color: 'Ice Blue',
        storage: '128GB',
        ram: '8GB',
        condition: ProductCondition.SEMINEW,
        price: 2299,
        promotional_price: 2099,
        cost_price: 1890,
        weight_grams: 213,
        is_active: true,
      },
    ],
    images: [
      {
        id: 'img-a55-main',
        url: 'https://images.unsplash.com/photo-1610945265064-0e34e5519bbf?auto=format&fit=crop&w=900&q=80',
        alt_text: 'Galaxy A55 em azul claro',
        sort_order: 1,
        is_primary: true,
      },
    ],
    created_at: '2026-05-12T12:00:00.000Z',
    updated_at: '2026-05-25T12:00:00.000Z',
  },
  {
    id: 'product-case-magsafe',
    name: 'Capinha MagSafe Premium',
    slug: 'capinha-magsafe-premium',
    short_description: 'Proteção transparente com borda reforçada e encaixe preciso.',
    description:
      'Capinha premium com suporte a carregamento MagSafe, toque macio e construção reforçada para uso diário.',
    status: ProductStatus.PUBLISHED,
    is_featured: false,
    tags: ['magsafe', 'capinha', 'iphone'],
    seo_title: 'Capinha MagSafe Premium | FAST SHOPPING',
    seo_description: 'Capinha premium para iPhone com borda reforçada e MagSafe.',
    og_image_url: 'https://images.unsplash.com/photo-1601593346740-925612772716?auto=format&fit=crop&w=900&q=80',
    warranty: 'Garantia de 30 dias',
    accessories_included: 'Manual de instalação',
    invoice_available: true,
    battery_health: null,
    model_compatible: 'iPhone 15 / 15 Pro / 15 Pro Max',
    material: 'TPU com aro reforçado',
    protection_type: 'Proteção traseira e lateral',
    reinforced_edge: true,
    brand: fastshoppingBrand,
    category: casesCategory,
    min_price: 149,
    min_promotional_price: 119,
    total_stock: 20,
    variants: [
      {
        id: 'variant-case-magsafe-clear',
        sku: 'CASE-MAG-CLEAR',
        name: 'Transparente',
        color: 'Transparente',
        storage: 'Único',
        ram: 'N/A',
        condition: ProductCondition.NEW,
        price: 149,
        promotional_price: 119,
        cost_price: 70,
        weight_grams: 120,
        is_active: true,
      },
    ],
    images: [
      {
        id: 'img-case-main',
        url: 'https://images.unsplash.com/photo-1601593346740-925612772716?auto=format&fit=crop&w=900&q=80',
        alt_text: 'Capinha transparente premium',
        sort_order: 1,
        is_primary: true,
      },
    ],
    created_at: '2026-05-08T12:00:00.000Z',
    updated_at: '2026-05-22T12:00:00.000Z',
  },
  {
    id: 'product-jbl-wave',
    name: 'Fone JBL Wave Buds',
    slug: 'fone-jbl-wave-buds',
    short_description: 'Som encorpado e conforto para chamadas e música.',
    description:
      'Earbuds leves, com estojo compacto e assinatura sonora JBL para quem quer praticidade com personalidade.',
    status: ProductStatus.PUBLISHED,
    is_featured: true,
    tags: ['jbl', 'fone', 'bluetooth'],
    seo_title: 'Fone JBL Wave Buds | FAST SHOPPING',
    seo_description: 'Fone Bluetooth com som JBL e encaixe confortável.',
    og_image_url: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=900&q=80',
    warranty: 'Garantia de 90 dias',
    accessories_included: 'Estojo e cabo USB-C',
    invoice_available: true,
    battery_health: null,
    model_compatible: 'Bluetooth universal',
    material: 'Policarbonato premium',
    protection_type: 'Estojo protetor',
    reinforced_edge: false,
    brand: jblBrand,
    category: headphonesCategory,
    min_price: 299,
    min_promotional_price: null,
    total_stock: 15,
    variants: [
      {
        id: 'variant-jbl-wave-black',
        sku: 'JBL-WAVE-BLK',
        name: 'Preto',
        color: 'Preto',
        storage: 'Único',
        ram: 'N/A',
        condition: ProductCondition.NEW,
        price: 299,
        promotional_price: null,
        cost_price: 180,
        weight_grams: 95,
        is_active: true,
      },
    ],
    images: [
      {
        id: 'img-jbl-main',
        url: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=900&q=80',
        alt_text: 'Fone JBL Wave Buds preto',
        sort_order: 1,
        is_primary: true,
      },
    ],
    created_at: '2026-05-14T12:00:00.000Z',
    updated_at: '2026-05-24T12:00:00.000Z',
  },
];

const baseReviews: Review[] = [
  {
    id: 'review-1',
    product_id: 'product-iphone-15-pro-max',
    user_id: 'user-demo',
    user_name: 'Mariana Costa',
    rating: 5,
    title: 'Aparelho impecável',
    comment: 'Chegou muito bem embalado, bateria excelente e visual premium. Ótimo para testar novos layouts na vitrine.',
    is_approved: true,
    created_at: '2026-05-20T10:30:00.000Z',
  },
  {
    id: 'review-2',
    product_id: 'product-galaxy-a55',
    user_id: 'user-demo-2',
    user_name: 'Carlos Mendes',
    rating: 4,
    title: 'Bom custo-benefício',
    comment: 'Tela linda e ótima pegada. Visualmente ficou muito bom na página de produto.',
    is_approved: true,
    created_at: '2026-05-21T14:10:00.000Z',
  },
];

const seedOrders: Order[] = [
  {
    id: 'order-demo-1',
    order_number: 'TC-2026-000101',
    customer_name: 'Cliente Demo',
    customer_email: 'demo@fastshopping.com',
    customer_phone: '11999999999',
    status: OrderStatus.DELIVERED,
    subtotal: 4299,
    discount: 0,
    shipping_cost: 0,
    total: 4299,
    coupon_code: null,
    shipping_method: ShippingMethod.STORE_PICKUP,
    tracking_code: null,
    notes: 'Pedido de demonstração para a área Minha Conta.',
    items: [
      {
        id: 'order-item-demo-1',
        product_name: 'iPhone 15 Pro Max Seminovo',
        variant_name: '128GB Natural Titanium',
        sku: 'IP15PM-128-NAT',
        quantity: 1,
        unit_price: 4299,
        total_price: 4299,
        image_url: 'https://images.unsplash.com/photo-1695048133142-1a20484d2569?auto=format&fit=crop&w=900&q=80',
      },
    ],
    addresses: [
      {
        id: 'address-demo-1',
        type: 'store_pickup',
        street: 'Av. Paulista',
        number: '900',
        complement: 'Loja 12',
        neighborhood: 'Bela Vista',
        city: 'São Paulo',
        state: 'SP',
        zip_code: '01310930',
        recipient_name: 'Cliente Demo',
        recipient_phone: '11999999999',
      },
    ],
    payments: [
      {
        id: 'payment-demo-1',
        method: PaymentMethod.PIX,
        amount: 4299,
        status: 'paid',
        pix_code: null,
        pix_qr_code_url: undefined,
        paid_at: '2026-05-18T18:20:00.000Z',
      },
    ],
    status_history: [
      {
        id: 'history-demo-1',
        old_status: 'pending_payment',
        new_status: 'paid',
        note: 'Pagamento aprovado via PIX',
        created_at: '2026-05-18T18:20:00.000Z',
      },
      {
        id: 'history-demo-2',
        old_status: 'paid',
        new_status: 'delivered',
        note: 'Pedido entregue ao cliente',
        created_at: '2026-05-19T15:00:00.000Z',
      },
    ],
    created_at: '2026-05-18T17:40:00.000Z',
    updated_at: '2026-05-19T15:00:00.000Z',
  },
];

const zipDirectory: Record<string, ZipLookupResult> = {
  '01001000': {
    street: 'Praça da Sé',
    neighborhood: 'Sé',
    city: 'São Paulo',
    state: 'SP',
    zip_code: '01001000',
  },
  '01310930': {
    street: 'Avenida Paulista',
    neighborhood: 'Bela Vista',
    city: 'São Paulo',
    state: 'SP',
    zip_code: '01310930',
  },
  '22041001': {
    street: 'Avenida Atlântica',
    neighborhood: 'Copacabana',
    city: 'Rio de Janeiro',
    state: 'RJ',
    zip_code: '22041001',
  },
};

export function getCategories(): Category[] {
  return clone(categories);
}

export function getAllProducts(): Product[] {
  return clone(products);
}

export function getFeaturedProducts(limit = 8): Product[] {
  return clone(products.filter((product) => product.is_featured).slice(0, limit));
}

export function getProductBySlug(slug: string): Product | undefined {
  const found = products.find((product) => product.slug === slug);
  return found ? clone(found) : undefined;
}

export function getProductById(productId: string): Product | undefined {
  const found = products.find((product) => product.id === productId);
  return found ? clone(found) : undefined;
}

export function getProductAndVariantByVariantId(variantId: string): { product: Product; variant: Product['variants'][number] } | undefined {
  for (const product of products) {
    const variant = product.variants.find((entry) => entry.id === variantId);
    if (variant) {
      return { product: clone(product), variant: clone(variant) };
    }
  }
  return undefined;
}

function sortProducts(items: Product[], sort?: string) {
  const sorted = [...items];
  switch (sort) {
    case 'price_asc':
      sorted.sort((a, b) => (a.min_promotional_price ?? a.min_price) - (b.min_promotional_price ?? b.min_price));
      break;
    case 'price_desc':
      sorted.sort((a, b) => (b.min_promotional_price ?? b.min_price) - (a.min_promotional_price ?? a.min_price));
      break;
    case 'newest':
      sorted.sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
      break;
    case 'name':
      sorted.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
      break;
    default:
      sorted.sort((a, b) => Number(b.is_featured) - Number(a.is_featured) || Date.parse(b.updated_at) - Date.parse(a.updated_at));
      break;
  }
  return sorted;
}

export function listProducts(params: ProductQuery = {}): ListResponse<Product> {
  const featured = params.featured === true || params.featured === 'true';
  const category = params.category?.toLowerCase();
  const search = params.search?.trim().toLowerCase();
  const page = Math.max(1, Number(params.page ?? 1));
  const perPage = Math.max(1, Number(params.per_page ?? 20));

  let filtered = products.filter((product) => product.status === ProductStatus.PUBLISHED);

  if (featured) {
    filtered = filtered.filter((product) => product.is_featured);
  }

  if (category) {
    filtered = filtered.filter((product) => product.category?.slug?.toLowerCase() === category);
  }

  if (search) {
    filtered = filtered.filter((product) => {
      const haystack = [
        product.name,
        product.short_description,
        product.description,
        product.brand?.name,
        product.category?.name,
        ...product.tags,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(search);
    });
  }

  const ordered = sortProducts(filtered, params.sort);
  const total = ordered.length;
  const totalPages = Math.max(1, Math.ceil(total / perPage));
  const sliceStart = (page - 1) * perPage;
  const data = ordered.slice(sliceStart, sliceStart + perPage).map((product) => clone(product));

  return {
    data,
    meta: {
      page,
      per_page: perPage,
      total,
      total_pages: totalPages,
    },
  };
}

export function getInitialReviews(): Review[] {
  return clone(baseReviews);
}

export function getSeedOrders(): Order[] {
  return clone(seedOrders);
}

export function lookupAddressByZipCode(zipCode: string): ZipLookupResult | null {
  const normalized = zipCode.replace(/\D/g, '');
  if (zipDirectory[normalized]) {
    return clone(zipDirectory[normalized]);
  }

  if (normalized.length === 8) {
    return {
      street: 'Rua Demo de Layout',
      neighborhood: 'Centro',
      city: 'São Paulo',
      state: 'SP',
      zip_code: normalized,
    };
  }

  return null;
}

export function buildCheckoutResponse(order: Order, paymentMethod: PaymentMethod): CheckoutCompleteResponse {
  const pixPayment = order.payments.find((payment) => payment.method === PaymentMethod.PIX);

  return {
    order_id: order.id,
    order_number: order.order_number,
    status: order.status,
    total: order.total,
    payment_method: paymentMethod,
    pix_code: pixPayment?.pix_code ?? null,
    pix_qr_code_url: pixPayment?.pix_qr_code_url ?? null,
    created_at: order.created_at,
  };
}
