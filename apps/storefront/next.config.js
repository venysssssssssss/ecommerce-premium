const path = require('path');
const { withSentryConfig } = require('@sentry/nextjs');

function buildImageRemotePatterns() {
  const patterns = [
    {
      protocol: 'http',
      hostname: 'localhost',
      port: '9000',
      pathname: '/fastshopping-media/**',
    },
  ];
  const seen = new Set(['http|localhost|9000']);

  const addUrl = (raw) => {
    if (!raw) return;
    let url;
    try {
      url = new URL(raw);
    } catch {
      return;
    }
    const protocol = url.protocol.replace(/:$/, '');
    const key = `${protocol}|${url.hostname}|${url.port}`;
    if (seen.has(key)) return;
    seen.add(key);
    const pattern = { protocol, hostname: url.hostname };
    if (url.port) pattern.port = url.port;
    patterns.push(pattern);
  };

  addUrl(process.env.MINIO_PUBLIC_URL || 'http://localhost:9050');
  addUrl(process.env.NEXT_PUBLIC_API_URL);
  addUrl('https://fastshopping.com.br');
  patterns.push({ protocol: 'https', hostname: '**.fastshopping.com.br' });

  return patterns;
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  reactStrictMode: true,
  transpilePackages: ['@fastshopping/ui'],
  experimental: {
    instrumentationHook: true,
    outputFileTracingRoot: path.join(__dirname, '../../'),
  },
  images: {
    remotePatterns: buildImageRemotePatterns(),
  },
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: process.env.API_INTERNAL_URL
          ? 'http://api:8000/api/:path*'
          : 'http://localhost:8000/api/:path*',
      },
    ];
  },
};

// withSentryConfig is a no-op for runtime when SENTRY_DSN is unset; source-map
// upload only runs when SENTRY_AUTH_TOKEN + org/project are provided in CI.
module.exports = withSentryConfig(nextConfig, {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  silent: !process.env.CI,
  disableLogger: true,
  widenClientFileUpload: true,
});
