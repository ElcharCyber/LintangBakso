import { NextRequest } from 'next/server';
import { apiError, apiSuccess } from '@/lib/api-helpers';
import { AuthServiceError, login } from '@/lib/services/auth.service';
import { validateLogin } from '@/lib/validations/auth.schema';

export async function POST(request: NextRequest) {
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
  // Mendukung `email` sesuai API Contract maupun `identifier` dari form login FE.
  const rawEmail =
    typeof record.email === 'string'
      ? record.email
      : typeof record.identifier === 'string'
        ? record.identifier
        : '';
  const rawPassword =
    typeof record.password === 'string' ? record.password : '';

  const validation = validateLogin({
    email: rawEmail,
    password: rawPassword,
  });

  if (!validation.success) {
    const details = validation.error.issues.map((issue) => ({
      field: issue.path.join('.') || undefined,
      message: issue.message,
    }));

    return apiError(
      'VALIDATION_ERROR',
      'Email atau password tidak valid.',
      422,
      details,
    );
  }

  try {
    const user = await login(validation.data);

    return apiSuccess({ user }, 'Login berhasil', 200);
  } catch (error) {
    if (error instanceof AuthServiceError) {
      return apiError(error.code, error.message, error.status);
    }

    console.error('[POST /api/auth/login] Unexpected error:', error);

    return apiError(
      'INTERNAL_ERROR',
      'Terjadi kesalahan server saat memproses login.',
      500,
    );
  }
}
