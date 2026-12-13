
import { timingSafeEqual } from 'node:crypto';
import { NextRequest } from 'next/server';
import { getJakartaDateString } from '@/lib/ai';
import { apiError, apiSuccess } from '@/lib/api-helpers';
import {
  CronConflictError,
  runDailyProcessing,
} from '@/lib/services/cron.service';
import { validateCronDailyProcessing } from '@/lib/validations/cron.schema';

function isAuthorizedCronRequest(request: NextRequest): boolean {
  const secret = process.env.CRON_SECRET?.trim();

  if (!secret) return false;

  const authHeader = request.headers.get('authorization');

  if (!authHeader?.startsWith('Bearer ')) return false;

  const providedToken = authHeader.slice('Bearer '.length).trim();
  const expectedBuffer = Buffer.from(secret, 'utf8');
  const providedBuffer = Buffer.from(providedToken, 'utf8');

  if (expectedBuffer.length !== providedBuffer.length) return false;

  return timingSafeEqual(expectedBuffer, providedBuffer);
}

async function executeDailyProcessing(body: unknown) {
  const validation = validateCronDailyProcessing(body);

  if (!validation.success) {
    const details = validation.error.issues.map((issue) => ({
      field: issue.path.join('.') || undefined,
      message: issue.message,
    }));

    return apiError(
      'VALIDATION_ERROR',
      details[0]?.message ?? 'Parameter daily processing tidak valid.',
      422,
      details,
    );
  }

  const targetDate =
    validation.data.targetDate ?? getJakartaDateString(1);

  const forceRerun = validation.data.forceRerun;

  try {
    const result = await runDailyProcessing(targetDate, forceRerun);

    return apiSuccess(result, 'Daily processing berhasil dijalankan', 200);
  } catch (error) {
    if (error instanceof CronConflictError) {
      return apiError('CONFLICT', error.message, 409);
    }

    console.error(
      '[CRON daily-processing] Unexpected error:',
      error,
    );

    return apiError(
      'INTERNAL_ERROR',
      'Terjadi kesalahan server saat menjalankan daily processing.',
      500,
    );
  }
}

// Dipanggil otomatis oleh Vercel Cron.
export async function GET(request: NextRequest) {
  if (!isAuthorizedCronRequest(request)) {
    return apiError(
      'UNAUTHORIZED',
      'Token otorisasi cron tidak valid atau tidak ditemukan.',
      401,
    );
  }

  return executeDailyProcessing({});
}

// Tetap mempertahankan dukungan POST yang sudah ada.
export async function POST(request: NextRequest) {
  if (!isAuthorizedCronRequest(request)) {
    return apiError(
      'UNAUTHORIZED',
      'Token otorisasi cron tidak valid atau tidak ditemukan.',
      401,
    );
  }

  let body: unknown = {};
  const rawBody = await request.text();

  if (rawBody.trim().length > 0) {
    try {
      body = JSON.parse(rawBody);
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
  }

  return executeDailyProcessing(body);
}
