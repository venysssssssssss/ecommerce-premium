import type { Metadata, Viewport } from 'next';
import { headers } from 'next/headers';
import {
  Space_Grotesk,
  IBM_Plex_Mono,
  Anton,
  IBM_Plex_Sans,
  DM_Serif_Display,
  DM_Sans,
  DM_Mono,
  Instrument_Serif,
  Inter,
  JetBrains_Mono,
} from 'next/font/google';
import './globals.css';
import '@fastshopping/ui/src/auth/auth.css';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { Providers } from '@/components/layout/Providers';
import { CookieConsent } from '@/components/layout/CookieConsent';
import { MobileBottomNav } from '@/components/layout/MobileBottomNav';
import { ServiceWorkerRegister } from '@/components/layout/ServiceWorkerRegister';
import { resolveStoreConfig } from '@/lib/theme';
import { themeToCSS, isDarkTheme } from '@fastshopping/ui';
import type { StoreConfig } from '@fastshopping/ui';
import { ThemePreviewListener } from '@/components/ThemePreviewListener';

// ─── Static font imports (all templates) ───
// Only the ACTIVE tenant template references 3 of these via CSS vars at runtime,
// so preloading all 10 families would push ~10 render-blocking <link rel=preload>
// the page never uses → LCP regression. preload:false keeps the @font-face but
// defers the fetch until the active font is actually referenced (display:swap
// covers the brief swap). The 3 in-use fonts still self-fetch on first paint.
const spaceGrotesk = Space_Grotesk({ subsets: ['latin'], display: 'swap', preload: false, variable: '--next-space-grotesk' });
const ibmPlexMono  = IBM_Plex_Mono({ weight: ['400','500','600'], subsets: ['latin'], display: 'swap', preload: false, variable: '--next-ibm-plex-mono' });
const anton        = Anton({ weight: '400', subsets: ['latin'], display: 'swap', preload: false, variable: '--next-anton' });
const ibmPlexSans  = IBM_Plex_Sans({ weight: ['400','500','600','700'], subsets: ['latin'], display: 'swap', preload: false, variable: '--next-ibm-plex-sans' });
const dmSerifDisplay = DM_Serif_Display({ weight: '400', subsets: ['latin'], display: 'swap', preload: false, variable: '--next-dm-serif-display', style: ['normal','italic'] });
const dmSans       = DM_Sans({ subsets: ['latin'], display: 'swap', preload: false, variable: '--next-dm-sans' });
const dmMono       = DM_Mono({ weight: ['400','500'], subsets: ['latin'], display: 'swap', preload: false, variable: '--next-dm-mono' });
const instrumentSerif = Instrument_Serif({ weight: '400', subsets: ['latin'], display: 'swap', preload: false, variable: '--next-instrument-serif', style: ['normal','italic'] });
const inter        = Inter({ subsets: ['latin'], display: 'swap', preload: false, variable: '--next-inter' });
const jetbrainsMono = JetBrains_Mono({ subsets: ['latin'], display: 'swap', preload: false, variable: '--next-jetbrains-mono' });

// ─── All font class names joined for <html> ───
const allFontVars = [
  spaceGrotesk.variable,
  ibmPlexMono.variable,
  anton.variable,
  ibmPlexSans.variable,
  dmSerifDisplay.variable,
  dmSans.variable,
  dmMono.variable,
  instrumentSerif.variable,
  inter.variable,
  jetbrainsMono.variable,
].join(' ');

// ─── Map font family names → next/font CSS variable ───
const FONT_VAR_MAP: Record<string, string> = {
  'Space Grotesk':     'var(--next-space-grotesk)',
  'IBM Plex Mono':     'var(--next-ibm-plex-mono)',
  'Anton':             'var(--next-anton)',
  'IBM Plex Sans':     'var(--next-ibm-plex-sans)',
  'DM Serif Display':  'var(--next-dm-serif-display)',
  'DM Sans':           'var(--next-dm-sans)',
  'DM Mono':           'var(--next-dm-mono)',
  'Instrument Serif':  'var(--next-instrument-serif)',
  'Geist':             'var(--next-inter)',
  'JetBrains Mono':    'var(--next-jetbrains-mono)',
};

function resolveFontVar(fontName: string, fallback: string): string {
  const cssVar = FONT_VAR_MAP[fontName];
  return cssVar ? `${cssVar}, ${fallback}` : `"${fontName}", ${fallback}`;
}

// ─── Build inline CSS vars from store config ───
function buildThemeStyle(config: StoreConfig): React.CSSProperties {
  const baseVars = themeToCSS(config.theme);
  // Override font vars to use next/font optimized refs
  return {
    ...baseVars,
    '--font-display': resolveFontVar(config.theme.fonts.display, 'serif'),
    '--font-body':    resolveFontVar(config.theme.fonts.body, 'sans-serif'),
    '--font-mono':    resolveFontVar(config.theme.fonts.mono, 'monospace'),
  } as React.CSSProperties;
}


function TrialWatermark({ config }: { config: StoreConfig }) {
  if (config.store.subscription_status !== 'trialing') return null;

  return (
    <div className="pointer-events-none fixed bottom-20 left-4 z-50 rounded-full border border-hair-strong bg-paper/90 px-3 py-1.5 text-[11px] font-semibold text-ink shadow-sm backdrop-blur md:bottom-4">
      Loja em trial · FastShopping
    </div>
  );
}

// ─── Dynamic metadata ───
export async function generateMetadata(): Promise<Metadata> {
  const headerList = await headers();
  const host = headerList.get('host') || 'localhost:3000';
  const config = await resolveStoreConfig(host);
  const proto = host.startsWith('localhost') || host.startsWith('127.') ? 'http' : 'https';

  return {
    metadataBase: new URL(`${proto}://${host}`),
    title: {
      default: config.store.name,
      template: `%s | ${config.store.name}`,
    },
    description: `${config.store.name} — sua loja online`,
    openGraph: {
      type: 'website',
      locale: 'pt_BR',
      siteName: config.store.name,
      title: config.store.name,
    },
  };
}

// ─── Theme-aware viewport (browser chrome color follows tenant theme) ───
export async function generateViewport(): Promise<Viewport> {
  const headerList = await headers();
  const host = headerList.get('host') || 'localhost:3000';
  const config = await resolveStoreConfig(host);
  const dark = isDarkTheme(config.theme.tokens);

  return {
    themeColor: dark ? '#0A0A0B' : config.theme.tokens.paper,
    width: 'device-width',
    initialScale: 1,
    viewportFit: 'cover',
  };
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const headerList = await headers();
  const host = headerList.get('host') || 'localhost:3000';
  const config = await resolveStoreConfig(host);
  const themeStyle = buildThemeStyle(config);
  const dark = isDarkTheme(config.theme.tokens);

  return (
    <html
      lang="pt-BR"
      className={allFontVars}
      style={themeStyle}
      data-theme={dark ? 'dark' : 'light'}
      data-template={config.theme.template}
    >
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              '@context': 'https://schema.org',
              '@type': 'Organization',
              name: config.store.name,
              url: `https://${host}`,
              contactPoint: config.theme.wordmark
                ? {
                    '@type': 'ContactPoint',
                    contactType: 'customer service',
                    availableLanguage: ['Portuguese'],
                  }
                : undefined,
            }),
          }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              '@context': 'https://schema.org',
              '@type': 'WebSite',
              name: config.store.name,
              url: `https://${host}`,
              potentialAction: {
                '@type': 'SearchAction',
                target: `https://${host}/produtos?q={search_term_string}`,
                'query-input': 'required name=search_term_string',
              },
            }),
          }}
        />
      </head>
      <body className="min-h-screen flex flex-col bg-paper text-ink pb-16 md:pb-0">
        <Providers storeConfig={config}>
          <Header />
          <main className="flex-1">{children}</main>
          <Footer />
          <CookieConsent />
          <MobileBottomNav />
          <TrialWatermark config={config} />
          <ThemePreviewListener />
          <ServiceWorkerRegister />
        </Providers>
      </body>
    </html>
  );
}
