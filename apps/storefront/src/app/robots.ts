import type { MetadataRoute } from 'next';
import { headers } from 'next/headers';

export default async function robots(): Promise<MetadataRoute.Robots> {
  const headerList = await headers();
  const host = headerList.get('host') || 'localhost:3000';
  const proto = host.includes('localhost') ? 'http' : 'https';
  const base = `${proto}://${host}`;

  return {
    rules: {
      userAgent: '*',
      allow: '/',
      // Transactional / private routes carry no SEO value.
      disallow: ['/carrinho', '/checkout/', '/minha-conta', '/pedido/'],
    },
    sitemap: `${base}/sitemap.xml`,
  };
}
