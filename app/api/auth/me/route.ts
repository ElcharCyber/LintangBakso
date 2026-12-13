import { apiError, apiSuccess } from '@/lib/api-helpers';
import { getCurrentUser } from '@/lib/services/auth.service';

export async function GET() {
  const user = await getCurrentUser();

  if (!user) {
    return apiError(
      'UNAUTHORIZED',
      'Sesi tidak valid atau belum login. Silakan masuk terlebih dahulu.',
      401,
    );
  }

  return apiSuccess({ user }, 'Data pengguna berhasil diambil', 200);
}
