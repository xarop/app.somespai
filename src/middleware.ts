import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { type NextRequest, NextResponse } from 'next/server';
import createIntlMiddleware from 'next-intl/middleware';
import { routing } from './lib/i18n/routing';
import { isCanonicalHost } from './lib/seo/site';

const intlMiddleware = createIntlMiddleware(routing);

export async function middleware(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const isMock =
    process.env.NEXT_PUBLIC_MOCK_DB === 'true' ||
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL === 'mock' ||
    process.env.NEXT_PUBLIC_SUPABASE_URL.startsWith('http://mock');

  let user = null;

  const hasAuthCookie = request.cookies
    .getAll()
    .some((c) => c.name.startsWith('sb-') && c.name.includes('auth-token'));

  if (isMock) {
    user = {
      id: '00000000-0000-0000-0000-000000000001',
      email: process.env.NEXT_PUBLIC_ADMIN_EMAIL || process.env.ADMIN_EMAIL || 'seed@somespai.cat',
      app_metadata: {},
      user_metadata: {},
      aud: 'authenticated',
      role: 'authenticated',
      created_at: new Date().toISOString(),
    } as any;
  } else if (hasAuthCookie) {
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() { return request.cookies.getAll(); },
          setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
            cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
            supabaseResponse = NextResponse.next({ request });
            cookiesToSet.forEach(({ name, value, options }) =>
              supabaseResponse.cookies.set(name, value, options as Parameters<typeof supabaseResponse.cookies.set>[2])
            );
          },
        },
      }
    );

    const { data } = await supabase.auth.getUser();
    user = data.user;
  }

  if (process.env.NODE_ENV === 'development' && !user && request.cookies.get('dev_admin_bypass')?.value === 'true') {
    user = {
      id: '00000000-0000-0000-0000-000000000001',
      email: process.env.NEXT_PUBLIC_ADMIN_EMAIL || process.env.ADMIN_EMAIL || 'seed@somespai.cat',
      app_metadata: {},
      user_metadata: {},
      aud: 'authenticated',
      role: 'authenticated',
      created_at: new Date().toISOString(),
    } as any;
  }

  // Protect /admin — redirect unauthenticated users to home
  if (!user && /\/admin/.test(request.nextUrl.pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = '/';
    const redirect = NextResponse.redirect(url);
    supabaseResponse.cookies.getAll().forEach(c => redirect.cookies.set(c.name, c.value));
    return redirect;
  }

  // Run i18n middleware and copy Supabase auth cookies to its response
  const intlResponse = intlMiddleware(request);
  supabaseResponse.cookies.getAll().forEach(c =>
    intlResponse.cookies.set(c.name, c.value)
  );

  // Cache public anonymous GET/HEAD responses at the edge CDN to stay well
  // within Cloudflare Workers CPU limits.
  const isPrivatePath =
    /\/(admin|perfil|publica|editar)(\/|$)/.test(request.nextUrl.pathname);
  if (
    !hasAuthCookie &&
    !isPrivatePath &&
    (request.method === 'GET' || request.method === 'HEAD')
  ) {
    intlResponse.headers.set(
      'Cache-Control',
      'public, s-maxage=300, stale-while-revalidate=86400'
    );
  }

  // Only allow indexing on the canonical domain (somespai.app).
  // Any other host (e.g. app.somespai.net, preview URLs) gets noindex, nofollow.
  const requestHost =
    request.headers.get('x-forwarded-host') || request.headers.get('host');
  if (!isCanonicalHost(requestHost)) {
    intlResponse.headers.set('X-Robots-Tag', 'noindex, nofollow');
  }

  return intlResponse;
}

export const config = {
  matcher: ['/((?!api|_next|_vercel|.*\\..*).*)'],
};
