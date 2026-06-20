import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { Providers } from '@/components/layout/Providers';
import { CookieConsent } from '@/components/layout/CookieConsent';

const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-inter',
});

export const metadata: Metadata = {
  title: {
    default: 'FAST SHOPPING — Celulares, Acessórios e Assistência Técnica',
    template: '%s | FAST SHOPPING',
  },
  description:
    'Loja premium de celulares seminovos, capinhas, películas, carregadores, fones e acessórios mobile. Assistência técnica especializada.',
  keywords: [
    'celulares',
    'capinhas',
    'películas',
    'acessórios mobile',
    'iPhone seminovo',
    'assistência técnica',
    'FAST SHOPPING',
  ],
  openGraph: {
    type: 'website',
    locale: 'pt_BR',
    siteName: 'FAST SHOPPING',
    title: 'FAST SHOPPING — Celulares e Acessórios Premium',
    description: 'Sua loja de tecnologia mobile com qualidade e garantia.',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-BR" className={inter.variable}>
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              '@context': 'https://schema.org',
              '@type': 'Organization',
              name: 'FAST SHOPPING',
              url: 'https://fastshopping.com.br',
              description: 'Loja premium de celulares seminovos e acessórios mobile',
              contactPoint: {
                '@type': 'ContactPoint',
                telephone: '+55-11-99999-9999',
                contactType: 'customer service',
                availableLanguage: ['Portuguese'],
              },
              sameAs: [
                'https://instagram.com/fastshopping',
                'https://wa.me/5511999999999',
              ],
            }),
          }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              '@context': 'https://schema.org',
              '@type': 'WebSite',
              name: 'FAST SHOPPING',
              url: 'https://fastshopping.com.br',
              potentialAction: {
                '@type': 'SearchAction',
                target: 'https://fastshopping.com.br/produtos?q={search_term_string}',
                'query-input': 'required name=search_term_string',
              },
            }),
          }}
        />
      </head>
      <body className="min-h-screen bg-surface-black flex flex-col">
        <Providers>
          <Header />
          <main className="flex-1">{children}</main>
          <Footer />
          <CookieConsent />
        </Providers>
      </body>
    </html>
  );
}
