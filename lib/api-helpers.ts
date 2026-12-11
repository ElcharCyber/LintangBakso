import { NextResponse } from 'next/server';
import { unstable_rethrow } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import type { User, UserRole } from '@/lib/types';

export type ApiErrorStatus = 400 | 401 | 403 | 404 | 409 | 422 | 500;

export type ApiErrorCode =
  | 'BAD_REQUEST'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'VALIDATION_ERROR'
  | 'INTERNAL_ERROR'
  | (string & {});

export type ApiErrorDetails =
  | Array<{ field?: string; message: string }>
  | Record<string, unknown>
  | string[];

export interface ApiSuccessEnvelope<T> {
  success: true;
  message: string;
  data: T;
  meta: {
    timestamp: string;
    [key: string]: unknown;
  };
}

export interface ApiErrorEnvelope {
  success: false;
  error: {
    code: string;
    message: string;
    details?: ApiErrorDetails;
  };
  meta: {
    timestamp: string;
  };
}

export type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>;

export type RequireRoleSuccess = {
  user: User;
  supabase: SupabaseServerClient;
  error: null;
};

export type RequireRoleFailure = {
  user: null;
  supabase: null;
  error: NextResponse<ApiErrorEnvelope>;
};

export type RequireRoleResult = RequireRoleSuccess | RequireRoleFailure;

/**
 * Membuat response sukses standar sesuai API Contract Bakso Lintang.
 */
export function apiSuccess<T>(
  data: T,
  message: string,
  status = 200,
  extraMeta?: Record<string, unknown>,
): NextResponse<ApiSuccessEnvelope<T>> {
  return NextResponse.json(
    {
      success: true,
      message,
      data,
      meta: {
        timestamp: new Date().toISOString(),
        ...(extraMeta ?? {}),
      },
    },
    { status },
  );
}

/**
 * Membuat response error standar sesuai API Contract Bakso Lintang.
 */
export function apiError(
  code: ApiErrorCode,
  message: string,
  status: ApiErrorStatus = 500,
  details?: ApiErrorDetails,
): NextResponse<ApiErrorEnvelope> {
  return NextResponse.json(
    {
      success: false,
      error: {
        code,
        message,
        ...(details !== undefined ? { details } : {}),
      },
      meta: {
        timestamp: new Date().toISOString(),
      },
    },
    { status },
  );
}

/**
 * Memvalidasi sesi Supabase Auth dan memeriksa role pengguna pada tabel `profiles`.
 */
export async function requireRole(
  allowedRoles: UserRole[],
): Promise<RequireRoleResult> {
  try {
    const supabase = await createClient();

    const { data: authData, error: authError } = await supabase.auth.getUser();

    if (authError || !authData.user) {
      return {
        user: null,
        supabase: null,
        error: apiError(
          'UNAUTHORIZED',
          'Sesi tidak valid atau belum login. Silakan masuk terlebih dahulu.',
          401,
        ),
      };
    }

    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('id, full_name, email, phone, avatar_url, role, created_at')
      .eq('id', authData.user.id)
      .single();

    if (profileError || !profile) {
      return {
        user: null,
        supabase: null,
        error: apiError(
          'UNAUTHORIZED',
          'Profil pengguna tidak ditemukan.',
          401,
        ),
      };
    }

    if (!allowedRoles.includes(profile.role)) {
      return {
        user: null,
        supabase: null,
        error: apiError(
          'FORBIDDEN',
          'Anda tidak memiliki hak akses untuk mengakses resource ini.',
          403,
        ),
      };
    }

    const user: User = {
      id: profile.id,
      name: profile.full_name,
      email: profile.email ?? authData.user.email ?? '',
      phone: profile.phone,
      avatarUrl: profile.avatar_url,
      role: profile.role,
      createdAt: profile.created_at,
    };

    return {
      user,
      supabase,
      error: null,
    };
  } catch (error) {
    unstable_rethrow(error);
    console.error('[requireRole] Unexpected error:', error);

    return {
      user: null,
      supabase: null,
      error: apiError(
        'INTERNAL_ERROR',
        'Terjadi kesalahan saat memverifikasi autentikasi pengguna.',
        500,
      ),
    };
  }
}

