import { NextRequest } from 'next/server';
import { apiError, apiSuccess } from '@/lib/api-helpers';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';

export async function DELETE(request: NextRequest) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return apiError(
      'BAD_REQUEST',
      'Request body harus berupa JSON yang valid.',
      400,
    );
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return apiError(
      'BAD_REQUEST',
      'Request body harus berupa objek JSON.',
      400,
    );
  }

  const record = body as Record<string, unknown>;
  const email =
    typeof record.email === 'string' ? record.email.trim().toLowerCase() : '';
  const password =
    typeof record.password === 'string' ? record.password : '';

  if (!email || !password) {
    return apiError(
      'VALIDATION_ERROR',
      'Email dan password konfirmasi wajib diisi.',
      422,
    );
  }

  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: sessionError,
    } = await supabase.auth.getUser();

    if (sessionError || !user) {
      return apiError(
        'UNAUTHORIZED',
        'Sesi login tidak valid atau sudah berakhir.',
        401,
      );
    }

    const { data: confirmation, error: confirmationError } =
      await supabase.auth.signInWithPassword({ email, password });

    if (
      confirmationError ||
      !confirmation.user ||
      confirmation.user.id !== user.id
    ) {
      return apiError(
        'FORBIDDEN',
        'Email atau password konfirmasi salah.',
        403,
      );
    }

    const supabaseAdmin = createAdminClient();
    const { error: deleteError } =
      await supabaseAdmin.auth.admin.deleteUser(user.id);

    if (deleteError) {
      console.error(
        '[DELETE /api/auth/delete-account] Admin delete error:',
        deleteError,
      );
      return apiError(
        'INTERNAL_ERROR',
        'Gagal menghapus akun secara permanen.',
        500,
      );
    }

    const { error: signOutError } = await supabase.auth.signOut();

    if (signOutError) {
      console.error(
        '[DELETE /api/auth/delete-account] Sign-out error:',
        signOutError,
      );
      return apiError(
        'INTERNAL_ERROR',
        'Akun berhasil dihapus, tetapi sesi gagal dibersihkan.',
        500,
      );
    }

    return apiSuccess(
      { id: user.id },
      'Akun berhasil dihapus secara permanen.',
      200,
    );
  } catch (error) {
    console.error('[DELETE /api/auth/delete-account] Error:', error);
    return apiError(
      'INTERNAL_ERROR',
      'Terjadi kesalahan saat menghapus akun.',
      500,
    );
  }
}
