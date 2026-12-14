import { apiError, apiSuccess, requireRole } from '@/lib/api-helpers';
import { callAI, getJakartaDateString } from '@/lib/ai';
import { runDailyProcessing } from '@/lib/services/cron.service';

export async function POST() {
  const auth = await requireRole(['owner']);

  if (auth.error) {
    return auth.error;
  }

  const railwayConfigured = Boolean(
    (process.env.AI_BASE_URL ?? process.env.NEXT_PUBLIC_AI_API_URL)?.trim(),
  );

  let railwayResult: unknown = null;
  let railwayError: string | null = null;

  // 1. Panggil backend FastAPI Railway POST /api/v1/ai/run-nightly jika dikonfigurasi
  if (railwayConfigured) {
    try {
      railwayResult = await callAI('run-nightly');
    } catch (error) {
      railwayError =
        error instanceof Error
          ? error.message
          : 'Gagal menjalankan run-nightly di backend Railway.';
      console.warn('[POST /api/ai/run-nightly] Railway call warning:', railwayError);
    }
  }

  // 2. Jalankan fallback lokal jika Railway tidak dikonfigurasi atau gagal,
  //    sehingga proyeksi 7 hari dan daftar belanja di Supabase tetap ter-update.
  let localFallbackResult: unknown = null;
  if (!railwayResult) {
    try {
      const targetDate = getJakartaDateString(1);
      localFallbackResult = await runDailyProcessing(targetDate, true);
    } catch (fallbackError) {
      console.error(
        '[POST /api/ai/run-nightly] Local fallback error:',
        fallbackError,
      );

      if (railwayError) {
        return apiError(
          'AI_PIPELINE_ERROR',
          `Gagal menjalankan proyeksi otomatis (${railwayError}).`,
          500,
        );
      }

      return apiError(
        'INTERNAL_ERROR',
        'Gagal menjalankan perhitungan ulang proyeksi otomatis.',
        500,
      );
    }
  }

  return apiSuccess(
    {
      source: railwayResult ? 'railway' : 'local_fallback',
      railway: railwayResult,
      localFallback: localFallbackResult,
      warning: railwayError,
    },
    railwayResult
      ? 'Pipeline proyeksi 7 hari & AI Railway berhasil dijalankan.'
      : 'Proyeksi 7 hari berhasil diperbarui melalui kalkulasi lokal.',
    200,
  );
}
