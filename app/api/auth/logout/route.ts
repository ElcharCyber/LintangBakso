import { apiError, apiSuccess, requireRole } from '@/lib/api-helpers';

export async function POST() {
  const auth = await requireRole(['owner', 'kitchen_staff']);

  if (auth.error) {
    return auth.error;
  }

  try {
    const { error } = await auth.supabase.auth.signOut();

    if (error) {
      return apiError('INTERNAL_ERROR', 'Gagal keluar dari akun.', 500);
    }

    return apiSuccess(null, 'Logout berhasil', 200);
  } catch (error) {
    console.error('[POST /api/auth/logout] Unexpected error:', error);

    return apiError(
      'INTERNAL_ERROR',
      'Terjadi kesalahan server saat memproses logout.',
      500,
    );
  }
}
