import type { Metadata } from 'next';
import { Bricolage_Grotesque, Hanken_Grotesk, JetBrains_Mono } from 'next/font/google';
import { FastShoppingBrand } from '@fastshopping/ui';
import './globals.css';

const display = Bricolage_Grotesque({
  subsets: ['latin'],
  weight: ['500', '600', '700', '800'],
  variable: '--font-disp',
  display: 'swap',
});
const sans = Hanken_Grotesk({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-body',
  display: 'swap',
});
const mono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-mono-f',
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3020'),
  title: 'FastShopping — Cada número tem um próximo passo',
  description:
    'Loja, pedidos, estoque, pagamentos e decisões no mesmo sistema. A FastShopping organiza sua operação de e-commerce e mostra onde agir agora. Teste grátis por 20 dias.',
  openGraph: {
    title: 'FastShopping — O sistema operacional do lucro para e-commerces',
    description:
      'Loja, pedidos, estoque e pagamentos no mesmo sistema. Cada número vira um próximo passo.',
    type: 'website',
    locale: 'pt_BR',
  },
  twitter: { card: 'summary_large_image' },
  icons: { icon: FastShoppingBrand.favicon },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${display.variable} ${sans.variable} ${mono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
