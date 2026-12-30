export const CANONICAL_HOST = 'somespai.app';
export const CANONICAL_URL = `https://${CANONICAL_HOST}`;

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
