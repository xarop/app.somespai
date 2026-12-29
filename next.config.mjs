import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./src/lib/i18n/request.ts');

/** @type {import('next').NextConfig} */

const isExport = process.env.NEXT_EXPORT === 'true';
const isCloudflare = process.env.CLOUDFLARE_DEPLOY === 'true';

const nextConfig = {
  reactStrictMode: true,
  images: {
    // Cloudflare Workers no té /_next/image gratuït; a Vercel mantenim optimització nativa
    unoptimized: isCloudflare,
    formats: ['image/avif', 'image/webp'],
    remotePatterns: [
      { protocol: 'https', hostname: '**.supabase.co' },
      { protocol: 'https', hostname: '*.r2.dev' },
    ],
  },
  experimental: {
    serverActions: {
      bodySizeLimit: '10mb',
    },
  },
  output: isExport ? 'export' : undefined,
  // Para rutas relativas en export estático
  basePath: isExport ? '/app.somespai' : undefined,
  assetPrefix: isExport ? '/app.somespai/' : undefined,
};

export default withNextIntl(nextConfig);
