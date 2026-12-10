import { NextRequest } from 'next/server';
import {
  buildEmptyTrendsFallback,
  generateMarketTrendsWithGemini,
  getJakartaDateString,
  persistMarketTrends,
  readCachedTrendsAndSummary,
} from '@/lib/ai';
import { apiError, apiSuccess, requireRole } from '@/lib/api-helpers';
import { createAdminClient } from '@/lib/supabase/admin';
import type { MarketTrendsData } from '@/lib/types';
import { validateTrendsQuery } from '@/lib/validations/trends.schema';

export async function GET(request: NextRequest) {
  const auth = await requireRole(['owner']);

  if (auth.error) {
    return auth.error;
  }

  const rawRefresh = request.nextUrl.searchParams.get('refresh');
  const validation = validateTrendsQuery({
    refresh: rawRefresh ?? undefined,
  });

  if (!validation.success) {
    const details = validation.error.issues.map((issue) => ({
      field: 'refresh',
      message: issue.message,
    }));

    return apiError(
      'VALIDATION_ERROR',
      'Parameter query market trends tidak valid.',
      422,
      details,
    );
  }

  const { refresh } = validation.data;

  try {
    const cachedResponse = await readCachedTrendsAndSummary(auth.supabase);

    if (!cachedResponse.ok) {
      console.error('[GET /api/trends] Cache read error:', cachedResponse.error);
      return apiError(
        'INTERNAL_ERROR',
        'Gagal membaca data market trends dari database.',
        500,
      );
    }

    const cached = cachedResponse.result;
    const shouldRefresh = refresh || cached.isStale || !cached.hasAnyData;

    if (!shouldRefresh) {
      return apiSuccess(
        cached.data,
        'Data market trends berhasil diambil',
        200,
        { isFallback: false },
      );
    }

    const todayJakarta = getJakartaDateString(0);
    const geminiResult = await generateMarketTrendsWithGemini(todayJakarta);

    if (!geminiResult.ok) {
      const fallbackData = cached.hasAnyData
        ? cached.data
        : buildEmptyTrendsFallback();

      return apiSuccess(
        fallbackData,
        'Data market trends berhasil diambil',
        200,
        {
          isFallback: true,
          fallbackReason: geminiResult.reason,
        },
      );
    }

    const writer = process.env.SUPABASE_SERVICE_ROLE_KEY
      ? createAdminClient()
      : auth.supabase;

    const persistTrendsResult = await persistMarketTrends(
      writer,
      geminiResult.commodities,
      geminiResult.foodTrends,
      todayJakarta,
    );

    if (persistTrendsResult.error) {
      console.warn(
        '[GET /api/trends] Failed to persist market_trends:',
        persistTrendsResult.error,
      );
    }

    // Simpan ringkasan eksekutif terbaru (non-blocking jika schema butuh run_id khusus).
    const { error: summaryInsertError } = await writer
      .from('executive_summaries')
      .insert({
        headline: geminiResult.executiveSummary.headline,
        content: geminiResult.executiveSummary.content,
        action_items: geminiResult.executiveSummary.actionItems,
      });

    if (summaryInsertError) {
      console.warn(
        '[GET /api/trends] Failed to persist executive_summaries:',
        summaryInsertError.message,
      );
    }

    const freshData: MarketTrendsData = {
      commodities: geminiResult.commodities,
      foodTrends: geminiResult.foodTrends,
      executiveSummary: geminiResult.executiveSummary,
    };

    return apiSuccess(
      freshData,
      'Data market trends berhasil diambil',
      200,
      { isFallback: false },
    );
  } catch (error) {
    console.error('[GET /api/trends] Unexpected error:', error);

    return apiError(
      'INTERNAL_ERROR',
      'Terjadi kesalahan server saat mengambil data market trends.',
      500,
    );
  }
}
