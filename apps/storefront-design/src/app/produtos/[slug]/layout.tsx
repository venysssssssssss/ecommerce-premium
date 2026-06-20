import type { Metadata } from 'next';
import { getProductBySlug } from '@/mocks/catalog';

export async function generateMetadata({
  params,
}: {
  params: { slug: string };
}): Promise<Metadata> {
  const product = getProductBySlug(params.slug);

  if (!product) {
    return { title: 'Produto | FAST SHOPPING Design' };
  }

  return {
    title: product.seo_title || product.name,
    description: product.seo_description || product.short_description,
    alternates: {
      canonical: `https://fastshopping.com.br/produtos/${product.slug}`,
    },
    openGraph: {
      title: product.seo_title || product.name,
      description: product.seo_description || product.short_description,
      images: product.images?.[0]?.url ? [product.images[0].url] : [],
      type: 'website',
    } as Metadata['openGraph'],
  };
}

export default function ProductLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
