import type { Metadata } from 'next';
import type { ApiResponse, Product } from '@fastshopping/types';

const API_BASE = process.env.API_INTERNAL_URL || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api/v1';
const STORE_SLUG = process.env.NEXT_PUBLIC_STORE_SLUG || process.env.STORE_SLUG || 'fast-shopping';

export async function generateMetadata({
  params,
}: {
  params: { slug: string };
}): Promise<Metadata> {
  try {
    const res = await fetch(`${API_BASE}/public/products/${params.slug}`, {
      headers: { 'X-Store-Slug': STORE_SLUG },
      next: { revalidate: 3600 },
    });
    if (!res.ok) return { title: 'Produto | FAST SHOPPING' };
    const json: ApiResponse<Product> = await res.json();
    const product = json.data;

    return {
      title: product.seo_title || product.name,
      description: product.seo_description || product.short_description,
      alternates: {
        canonical: `https://fastshopping.com.br/produtos/${product.slug}`,
      },
      openGraph: {
        title: product.seo_title || product.name,
        description: product.seo_description || product.short_description,
        // og:image is provided by the colocated dynamic opengraph-image.tsx route
        type: 'website',
      } as Metadata['openGraph'],
    };
  } catch {
    return { title: 'Produto | FAST SHOPPING' };
  }
}

export default function ProductLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
