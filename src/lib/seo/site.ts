export const CANONICAL_HOST = 'somespai.app';
export const CANONICAL_URL = `https://${CANONICAL_HOST}`;
export const SUPPORTED_LOCALES = ['ca', 'es', 'en'] as const;

export type SupportedLocale = (typeof SUPPORTED_LOCALES)[number];

/**
 * Extract and normalize the hostname from a Host or X-Forwarded-Host header.
 */
export function normalizeHost(rawHost: string | null | undefined): string {
  if (!rawHost) return '';
  return rawHost.split(',')[0].trim().split(':')[0].toLowerCase();
}

/**
 * Returns true only when the request targets the canonical production domain.
 */
export function isCanonicalHost(rawHost: string | null | undefined): boolean {
  return normalizeHost(rawHost) === CANONICAL_HOST;
}

/**
 * Build an absolute canonical URL for a given locale and path.
 * Default locale ('ca') has no prefix (`localePrefix: 'as-needed'`).
 */
export function localizedUrl(locale: string, path: string): string {
  const prefix = locale === 'ca' ? '' : `/${locale}`;
  if (!path || path === '/') {
    return prefix ? `${CANONICAL_URL}${prefix}` : CANONICAL_URL;
  }
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${CANONICAL_URL}${prefix}${normalizedPath}`;
}

/**
 * Build Next.js Metadata `alternates` with self-referencing canonical URL,
 * hreflang links for all supported locales, and `x-default`.
 */
export function buildAlternates(
  locale: string,
  pathOrMap: string | Record<SupportedLocale, string>,
) {
  const getPath = (loc: SupportedLocale) =>
    typeof pathOrMap === 'string' ? pathOrMap : pathOrMap[loc];

  const currentLoc = (
    SUPPORTED_LOCALES as readonly string[]
  ).includes(locale)
    ? (locale as SupportedLocale)
    : 'ca';

  const languages = {
    ca: localizedUrl('ca', getPath('ca')),
    es: localizedUrl('es', getPath('es')),
    en: localizedUrl('en', getPath('en')),
    'x-default': localizedUrl('ca', getPath('ca')),
  };

  return {
    canonical: localizedUrl(currentLoc, getPath(currentLoc)),
    languages,
  };
}
