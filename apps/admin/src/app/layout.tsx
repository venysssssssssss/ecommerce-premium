import type { Metadata } from 'next';
import { Bricolage_Grotesque, Hanken_Grotesk, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import '@fastshopping/ui/src/auth/auth.css';
import { Providers } from '@/components/layout/Providers';
import { AuthWrapper } from '@/components/layout/AuthWrapper';
import { PageTransition } from '@/components/layout/PageTransition';

import { FastShoppingBrand, themeInitScript } from '@fastshopping/ui';

const display = Bricolage_Grotesque({
  subsets: ['latin'],
  weight: ['500', '600', '700', '800'],
  variable: '--font-bricolage',
  display: 'swap',
});
const sans = Hanken_Grotesk({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-hanken',
  display: 'swap',
});
const mono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-jetbrains',
  display: 'swap',
});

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
    <html
      lang="pt-BR"
      className={`${display.variable} ${sans.variable} ${mono.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body>
        <a href="#main-content" className="skip-link">
          Pular para o conteúdo
        </a>
        <Providers>
          <AuthWrapper>
            <PageTransition>
              {children}
            </PageTransition>
          </AuthWrapper>
        </Providers>
      </body>
    </html>
  );
}
