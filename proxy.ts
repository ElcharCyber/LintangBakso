
import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import type { Database } from '@/lib/supabase/database.types';

const PROTECTED_PAGE_PATTERN =
  /^\/(dashboard|forecasting|inventory|profile|sales|shopping|trends)(\/|$)/;
const OWNER_ONLY_PAGE_PATTERN =
  /^\/(forecasting|sales|trends)(\/|$)|^\/profile\/staff(\/|$)/;
const PUBLIC_ROUTE_PATTERN =
  /^\/register(?:\/|$)|^\/api\/auth\/register(?:\/|$)/;

export async function proxy(request: NextRequest) {
  if (PUBLIC_ROUTE_PATTERN.test(request.nextUrl.pathname)) {
    return NextResponse.next({
      request,
    });
  }

  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error('Konfigurasi Supabase belum lengkap.');
  }

  const supabase = createServerClient<Database>(
    supabaseUrl,
    supabaseAnonKey,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },

        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => {
            request.cookies.set(name, value);
          });

          supabaseResponse = NextResponse.next({
            request,
          });

          cookiesToSet.forEach(({ name, value, options }) => {
            supabaseResponse.cookies.set(name, value, options);
          });
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const isProtectedPage = PROTECTED_PAGE_PATTERN.test(
    request.nextUrl.pathname,
  );
  const isOwnerOnlyPage = OWNER_ONLY_PAGE_PATTERN.test(
    request.nextUrl.pathname,
  );

  const isDevelopment = process.env.NODE_ENV === 'development';

  if (isProtectedPage && !user && !isDevelopment) {
    const loginUrl = new URL('/login', request.url);

    const redirectResponse = NextResponse.redirect(loginUrl);

    supabaseResponse.cookies.getAll().forEach((cookie) => {
      redirectResponse.cookies.set(cookie);
    });

    return redirectResponse;
  }

  if (isOwnerOnlyPage && user) {
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .maybeSingle();

    if (profileError) {
      console.error(
        '[proxy] Failed to verify owner-only page access:',
        profileError,
      );
    }

    if (profileError || profile?.role !== 'owner') {
      const redirectResponse = NextResponse.redirect(
        new URL('/forbidden', request.url),
      );

      supabaseResponse.cookies.getAll().forEach((cookie) => {
        redirectResponse.cookies.set(cookie);
      });

      return redirectResponse;
    }
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
