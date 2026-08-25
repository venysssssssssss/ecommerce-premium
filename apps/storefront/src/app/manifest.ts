import type { MetadataRoute } from 'next';
import { FastShoppingBrand } from '@fastshopping/ui';

// PWA manifest — installable storefront (desktop + mobile).
// Store name is env-driven because the manifest route cannot resolve the
// per-host tenant; tenants override branding via theme tokens at runtime.
export default function manifest(): MetadataRoute.Manifest {
  const name = process.env.STORE_NAME || FastShoppingBrand.name;
  return {
    name,
    short_name: name,
    description: FastShoppingBrand.tagline,
    start_url: '/',
    display: 'standalone',
    background_color: FastShoppingBrand.colors.inkScale[950],
    theme_color: FastShoppingBrand.colors.inkScale[950],
    icons: [
      {
        src: '/icon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
        purpose: 'any',
      },
    ],
  };
}
