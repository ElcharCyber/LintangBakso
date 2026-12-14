import { timingSafeEqual } from 'node:crypto';
import { NextRequest } from 'next/server';
import { apiError, apiSuccess } from '@/lib/api-helpers';
import { createAdminClient } from '@/lib/supabase/admin';

const MAX_OWNER_ACCOUNTS = 3;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isValidSecretCode(provided: string, expected: string): boolean {
  const a = Buffer.from(provided.trim(), 'utf8');
  const b = Buffer.from(expected.trim(), 'utf8');
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export async function POST(request: NextRequest) {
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
  const secretCode =
    typeof body.secretCode === 'string' ? body.secretCode.trim() : '';

  if (!name) {
    return apiError('VALIDATION_ERROR', 'Nama lengkap wajib diisi.', 422);
  }

  if (!EMAIL_PATTERN.test(email)) {
    return apiError('VALIDATION_ERROR', 'Format email tidak valid.', 422);
  }

  if (password.length < 8) {
    return apiError(
      'VALIDATION_ERROR',
      'Password minimal 8 karakter.',
      422,
    );
  }

  if (!secretCode) {
    return apiError(
      'FORBIDDEN',
      'Kode rahasia Owner wajib diisi untuk mendaftar akun Owner.',
      403,
    );
  }

  const configuredSecret =
    process.env.OWNER_REGISTER_SECRET?.trim() ||
    process.env.OWNER_SECRET_CODE?.trim() ||
    '';

  if (!configuredSecret) {
    return apiError(
      'INTERNAL_ERROR',
      'OWNER_REGISTER_SECRET belum dikonfigurasi pada environment server (.env.local).',
      500,
    );
  }

  if (!isValidSecretCode(secretCode, configuredSecret)) {
    return apiError(
      'FORBIDDEN',
      'Kode rahasia Owner tidak sesuai. Pendaftaran hanya diperbolehkan untuk Owner.',
      403,
    );
  }

  try {
    const admin = createAdminClient();

    // Cek batas maksimal 3 akun Owner
    const { count: ownerCount, error: countError } = await admin
      .from('profiles')
      .select('id', { count: 'exact', head: true })
      .eq('role', 'owner');

    if (countError) {
      return apiError(
        'INTERNAL_ERROR',
        `Gagal memeriksa kuota akun Owner: ${countError.message}`,
        500,
      );
    }

    if ((ownerCount ?? 0) >= MAX_OWNER_ACCOUNTS) {
      return apiError(
        'FORBIDDEN',
        `Batas maksimal ${MAX_OWNER_ACCOUNTS} akun Owner sudah tercapai.`,
        403,
      );
    }

    const { data: createdAuth, error: authError } =
      await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: {
          full_name: name,
          role: 'owner',
        },
      });

    if (authError || !createdAuth?.user) {
      return apiError(
        'VALIDATION_ERROR',
        authError?.message || 'Gagal membuat akun Owner.',
        422,
      );
    }

    const { error: profileError } = await admin.from('profiles').upsert(
      {
        id: createdAuth.user.id,
        full_name: name,
        email,
        role: 'owner',
      },
      { onConflict: 'id' },
    );

    if (profileError) {
      await admin.auth.admin.deleteUser(createdAuth.user.id);
      return apiError(
        'INTERNAL_ERROR',
        `Gagal menyimpan profil Owner: ${profileError.message}`,
        500,
      );
    }

    return apiSuccess(
      {
        id: createdAuth.user.id,
        name,
        email,
        role: 'owner',
      },
      'Akun Owner berhasil dibuat. Silakan masuk menggunakan email dan password Anda.',
      201,
    );
  } catch (error) {
    console.error('[POST /api/auth/register] Error:', error);
    return apiError(
      'INTERNAL_ERROR',
      'Terjadi kesalahan server saat mendaftarkan akun Owner.',
      500,
    );
  }
}
