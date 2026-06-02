import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { Providers } from '@/components/layout/Providers';
import { AuthWrapper } from '@/components/layout/AuthWrapper';

import { FastShoppingBrand } from '@fastshopping/ui';

const inter = Inter({ subsets: ['latin'], display: 'swap' });

export const metadata: Metadata = {
  title: {
    default: 'FastShopping Admin',
    template: '%s | FastShopping Admin',
  },
  description: 'Painel administrativo FastShopping',
  robots: { index: false, follow: false },
  icons: {
    icon: FastShoppingBrand.favicon,
  },
  openGraph: {
    title: 'FastShopping Admin',
    description: 'Painel administrativo FastShopping',
    images: [
      {
        url: FastShoppingBrand.ogImage,
        width: 1200,
        height: 630,
        alt: 'FastShopping Admin',
      },
    ],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-BR" className={inter.className}>
      <body>
        <Providers>
          <AuthWrapper>
            {children}
          </AuthWrapper>
        </Providers>
      </body>
    </html>
  );
}
