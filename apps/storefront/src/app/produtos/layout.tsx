import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Produtos | FAST SHOPPING',
  description:
    'Celulares seminovos, capinhas, películas, carregadores e acessórios premium com garantia e assistência técnica.',
  alternates: {
    canonical: 'https://fastshopping.com.br/produtos',
  },
  openGraph: {
    title: 'Produtos | FAST SHOPPING',
    description:
      'Celulares seminovos, capinhas, películas, carregadores e acessórios premium.',
    type: 'website',
  },
};

export default function ProductsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
