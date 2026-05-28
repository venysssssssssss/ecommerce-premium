import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Produtos | Thuram Cell',
  description:
    'Celulares seminovos, capinhas, películas, carregadores e acessórios premium com garantia e assistência técnica.',
  alternates: {
    canonical: 'https://thuramcell.com.br/produtos',
  },
  openGraph: {
    title: 'Produtos | Thuram Cell',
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
