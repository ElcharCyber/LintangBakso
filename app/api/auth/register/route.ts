import { timingSafeEqual } from 'node:crypto';
import { NextRequest } from 'next/server';
import { apiError, apiSuccess } from '@/lib/api-helpers';
import { createClient } from '@/lib/supabase/server';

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
  const confirmPassword =
    typeof body.confirmPassword === 'string' ? body.confirmPassword : '';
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

  if (!confirmPassword) {
    return apiError(
      'VALIDATION_ERROR',
      'Konfirmasi password wajib diisi.',
      422,
    );
  }

  if (password !== confirmPassword) {
    return apiError(
      'VALIDATION_ERROR',
      'Konfirmasi password tidak sesuai.',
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
    process.env.OWNER_REGISTRATION_SECRET?.trim() || '';

  if (!configuredSecret) {
    return apiError(
      'INTERNAL_ERROR',
      'OWNER_REGISTRATION_SECRET belum dikonfigurasi pada environment server (.env.local).',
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
    const supabase = await createClient();
    const { data, error: authError } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: name,
          role: 'owner',
        },
      },
    });

    if (authError) {
      const alreadyRegistered =
        authError.code === 'user_already_exists' ||
        authError.message.toLowerCase().includes('already registered');

      return apiError(
        alreadyRegistered ? 'CONFLICT' : 'VALIDATION_ERROR',
        authError.message,
        alreadyRegistered ? 409 : 422,
      );
    }

    if (!data.user) {
      return apiError(
        'INTERNAL_ERROR',
        'Supabase tidak mengembalikan pengguna setelah registrasi.',
        500,
      );
    }

    return apiSuccess(
      {
        id: data.user.id,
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
