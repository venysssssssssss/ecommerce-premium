'use client';

import type { Product } from '@fastshopping/types';

interface JsonLdProductProps {
  product: Product;
  baseUrl?: string;
}

export function JsonLdProduct({ product, baseUrl = 'https://fastshopping.com.br' }: JsonLdProductProps) {
  const primaryImage = product.images?.find((img) => img.is_primary) || product.images?.[0];
  const minPrice = product.min_price ?? 0;
  const promotionalPrice = product.min_promotional_price;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: product.short_description || product.description || '',
    sku: product.variants?.[0]?.sku,
    image: primaryImage?.url,
    brand: product.brand
      ? {
          '@type': 'Brand',
          name: product.brand.name,
        }
      : undefined,
    category: product.category?.name,
    offers: promotionalPrice
      ? {
          '@type': 'Offer',
          price: promotionalPrice.toFixed(2),
          priceCurrency: 'BRL',
          availability:
            product.total_stock > 0
              ? 'https://schema.org/InStock'
              : 'https://schema.org/OutOfStock',
          url: `${baseUrl}/produtos/${product.slug}`,
        }
      : {
          '@type': 'Offer',
          price: minPrice.toFixed(2),
          priceCurrency: 'BRL',
          availability:
            product.total_stock > 0
              ? 'https://schema.org/InStock'
              : 'https://schema.org/OutOfStock',
          url: `${baseUrl}/produtos/${product.slug}`,
        },
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
    />
  );
}
