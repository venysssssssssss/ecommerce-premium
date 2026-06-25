import { ImageResponse } from 'next/og';
import type { ApiResponse, Product } from '@fastshopping/types';
import { formatPrice } from '@/lib/format';

// S4.2.3a — dynamic Open Graph image per product (1200x630 social card).
export const runtime = 'nodejs';
export const alt = 'Produto | FAST SHOPPING';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

const API_BASE =
  process.env.API_INTERNAL_URL || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api/v1';
const STORE_SLUG = process.env.NEXT_PUBLIC_STORE_SLUG || process.env.STORE_SLUG || 'fast-shopping';

async function loadProduct(slug: string): Promise<Product | null> {
  try {
    const res = await fetch(`${API_BASE}/public/products/${slug}`, {
      headers: { 'X-Store-Slug': STORE_SLUG },
      next: { revalidate: 3600 },
    });
    if (!res.ok) return null;
    const json: ApiResponse<Product> = await res.json();
    return json.data;
  } catch {
    return null;
  }
}

export default async function ProductOgImage({ params }: { params: { slug: string } }) {
  const product = await loadProduct(params.slug);
  const name = product?.name ?? 'Produto';
  const priceValue = product?.min_promotional_price ?? product?.min_price ?? null;
  const price = typeof priceValue === 'number' ? formatPrice(priceValue) : null;
  const imageUrl = product?.og_image_url || product?.images?.[0]?.url || null;

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          background: 'linear-gradient(135deg, #0b0b0f 0%, #1a1320 100%)',
          color: '#f5f0e8',
          padding: '64px',
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <div
            style={{
              width: '20px',
              height: '20px',
              borderRadius: '6px',
              background: '#d4a24e',
            }}
          />
          <span style={{ fontSize: '32px', fontWeight: 700, letterSpacing: '0.04em' }}>
            FAST SHOPPING
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'flex-end', gap: '48px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
            <span style={{ fontSize: '64px', fontWeight: 800, lineHeight: 1.1 }}>{name}</span>
            {price ? (
              <span style={{ fontSize: '48px', fontWeight: 700, color: '#d4a24e', marginTop: '24px' }}>
                {price}
              </span>
            ) : null}
          </div>
          {imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={imageUrl}
              alt=""
              width={320}
              height={320}
              style={{ objectFit: 'cover', borderRadius: '24px' }}
            />
          ) : null}
        </div>
      </div>
    ),
    { ...size },
  );
}
