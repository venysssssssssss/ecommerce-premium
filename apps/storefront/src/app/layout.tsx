import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { Providers } from '@/components/layout/Providers';

const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-inter',
});

export const metadata: Metadata = {
  title: {
    default: 'Thuram Cell — Celulares, Acessórios e Assistência Técnica',
    template: '%s | Thuram Cell',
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
    'Thuram Cell',
  ],
  openGraph: {
    type: 'website',
    locale: 'pt_BR',
    siteName: 'Thuram Cell',
    title: 'Thuram Cell — Celulares e Acessórios Premium',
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
      <body className="min-h-screen bg-surface-black flex flex-col">
        <Providers>
          <Header />
          <main className="flex-1">{children}</main>
          <Footer />
        </Providers>
      </body>
    </html>
  );
}
