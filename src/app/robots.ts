import type { MetadataRoute } from 'next';
import { headers } from 'next/headers';
import { CANONICAL_HOST, CANONICAL_URL, isCanonicalHost } from '@/lib/seo/site';

export const dynamic = 'force-dynamic'; // host-aware, must run per request

export default async function robots(): Promise<MetadataRoute.Robots> {
  // Only allow indexing on the canonical domain (somespai.app).
  // Any other host (e.g. app.somespai.net, previews) is disallowed.
  let host = CANONICAL_HOST;
  try {
    const h = await headers();
    host = h.get('x-forwarded-host') || h.get('host') || CANONICAL_HOST;
  } catch {
    /* static-generation context — fall back to the canonical host */
  }

  if (!isCanonicalHost(host)) {
    return {
      rules: [
        {
          userAgent: '*',
          disallow: '/',
        },
      ],
    };
  }

  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        // Only the API and admin panel are kept out — they hold no indexable
        // content. Every public page (all locales, cities, spaces) is allowed.
        disallow: ['/api/', '/*/api/', '/admin', '/*/admin'],
      },
    ],
    sitemap: `${CANONICAL_URL}/sitemap.xml`,
    host: CANONICAL_URL,
  };
}
