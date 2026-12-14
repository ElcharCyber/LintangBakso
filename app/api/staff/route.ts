import { NextRequest } from 'next/server';
import { apiError, apiSuccess, requireRole } from '@/lib/api-helpers';
import { createAdminClient } from '@/lib/supabase/admin';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function GET() {
  const auth = await requireRole(['owner']);
  if (auth.error) return auth.error;

  try {
    const admin = createAdminClient();
    const { data, error } = await admin
      .from('profiles')
      .select('id, full_name, email, avatar_url, created_at')
      .eq('role', 'kitchen_staff')
      .order('created_at', { ascending: false });

    if (error) {
      return apiError(
        'INTERNAL_ERROR',
        `Gagal memuat daftar akun staff: ${error.message}`,
        500,
      );
    }

    const items = (data ?? []).map((row) => ({
      id: row.id,
      name: row.full_name,
      email: row.email ?? '',
      avatarUrl: row.avatar_url ?? null,
    }));

    return apiSuccess(items, 'Daftar akun staff berhasil dimuat.', 200);
  } catch (error) {
    console.error('[GET /api/staff] Error:', error);
    return apiError(
      'INTERNAL_ERROR',
      'Terjadi kesalahan saat mengambil daftar akun staff.',
      500,
    );
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireRole(['owner']);
  if (auth.error) return auth.error;

  let body: Record<string, unknown>;
  try {
    const parsed = await request.json();
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return apiError('BAD_REQUEST', 'Request body tidak valid.', 400);
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return apiError('BAD_REQUEST', 'Format JSON tidak valid.', 400);
  }

  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const email =
    typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';

  if (!name) {
    return apiError('VALIDATION_ERROR', 'Nama staff wajib diisi.', 422);
  }
  if (!EMAIL_PATTERN.test(email)) {
    return apiError('VALIDATION_ERROR', 'Format email staff tidak valid.', 422);
  }
  if (password.length < 8) {
    return apiError(
      'VALIDATION_ERROR',
      'Password minimal 8 karakter.',
      422,
    );
  }

  try {
    const admin = createAdminClient();
    const { data: createdAuth, error: authError } =
      await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: {
          full_name: name,
          role: 'kitchen_staff',
        },
      });

    if (authError || !createdAuth?.user) {
      return apiError(
        'VALIDATION_ERROR',
        authError?.message || 'Gagal membuat akun Kitchen Staff.',
        422,
      );
    }

    const { error: profileError } = await admin.from('profiles').upsert(
      {
        id: createdAuth.user.id,
        full_name: name,
        email,
        role: 'kitchen_staff',
      },
      { onConflict: 'id' },
    );

    if (profileError) {
      await admin.auth.admin.deleteUser(createdAuth.user.id);
      return apiError(
        'INTERNAL_ERROR',
        `Gagal menyimpan profil staff: ${profileError.message}`,
        500,
      );
    }

    return apiSuccess(
      {
        id: createdAuth.user.id,
        name,
        email,
        avatarUrl: null,
      },
      'Akun Kitchen Staff berhasil dibuat.',
      201,
    );
  } catch (error) {
    console.error('[POST /api/staff] Error:', error);
    return apiError(
      'INTERNAL_ERROR',
      'Terjadi kesalahan server saat membuat akun staff.',
      500,
    );
  }
}
