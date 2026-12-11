import { NextRequest } from 'next/server';
import {
  attachCommodityPriceHistory,
  buildEmptyTrendsFallback,
  fetchMarketTrendsFromAIService,
  generateMarketTrendsWithGemini,
  getJakartaDateString,
  persistMarketTrends,
  readCachedTrendsAndSummary,
} from '@/lib/ai';
import { apiError, apiSuccess, requireRole } from '@/lib/api-helpers';
import { createAdminClient } from '@/lib/supabase/admin';
import type { MarketTrendsData } from '@/lib/types';
import { validateTrendsQuery } from '@/lib/validations/trends.schema';

async function persistTrendsAndSummary(
  supabase: ReturnType<typeof createAdminClient> | Awaited<ReturnType<typeof requireRole>>['supabase'],
  data: MarketTrendsData,
  trendDate: string,
) {
  if (!supabase) return;

  const persistTrendsResult = await persistMarketTrends(
    supabase,
    data.commodities,
    data.foodTrends,
    trendDate,
  );

  if (persistTrendsResult.error) {
    console.warn(
      '[GET /api/trends] Failed to persist market_trends:',
      persistTrendsResult.error,
    );
  }

  // Simpan ringkasan eksekutif terbaru sesuai schema NOT NULL pada executive_summaries.
  const { error: summaryInsertError } = await supabase
    .from('executive_summaries')
    .insert({
      summary_date: trendDate,
      headline: data.executiveSummary.headline,
      content: data.executiveSummary.content,
      summary_text: data.executiveSummary.content,
      action_items: data.executiveSummary.actionItems,
      payload: {
        headline: data.executiveSummary.headline,
        content: data.executiveSummary.content,
        actionItems: data.executiveSummary.actionItems,
        generatedAt:
          data.executiveSummary.generatedAt ?? new Date().toISOString(),
      },
    });

  if (summaryInsertError) {
    console.warn(
      '[GET /api/trends] Failed to persist executive_summaries:',
      summaryInsertError.message,
    );
  }
}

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
    const writer = process.env.SUPABASE_SERVICE_ROLE_KEY
      ? createAdminClient()
      : auth.supabase;

    // 1. Jika Python AI Service (AI_BASE_URL / NEXT_PUBLIC_AI_API_URL) tersedia, coba ambil dari sana terlebih dahulu.
    const aiServiceResult = await fetchMarketTrendsFromAIService();
    if (aiServiceResult.ok) {
      await persistTrendsAndSummary(writer, aiServiceResult.data, todayJakarta);
      const commoditiesWithHistory = await attachCommodityPriceHistory(
        writer ?? auth.supabase,
        aiServiceResult.data.commodities,
      );

      return apiSuccess(
        {
          ...aiServiceResult.data,
          commodities: commoditiesWithHistory,
        },
        'Data Radar Tren berhasil diambil.',
        200,
        {
          isFallback: aiServiceResult.isFallback,
          ...(aiServiceResult.fallbackReason
            ? { fallbackReason: aiServiceResult.fallbackReason }
            : {}),
        },
      );
    }

    // 2. Gunakan Gemini REST API (GEMINI_API_KEY) jika AI Service eksternal tidak dikonfigurasi atau gagal.
    const geminiResult = await generateMarketTrendsWithGemini(todayJakarta);

    if (!geminiResult.ok) {
      const fallbackData = cached.hasAnyData
        ? cached.data
        : buildEmptyTrendsFallback();

      const fallbackReasons = [
        aiServiceResult.configured ? aiServiceResult.reason : null,
        geminiResult.reason,
      ]
        .filter(Boolean)
        .join(' ');

      return apiSuccess(
        fallbackData,
        'Data market trends berhasil diambil',
        200,
        {
          isFallback: true,
          fallbackReason: fallbackReasons || geminiResult.reason,
        },
      );
    }

    const freshData: MarketTrendsData = {
      commodities: geminiResult.commodities,
      foodTrends: geminiResult.foodTrends,
      executiveSummary: geminiResult.executiveSummary,
    };

    await persistTrendsAndSummary(writer, freshData, todayJakarta);
    const commoditiesWithHistory = await attachCommodityPriceHistory(
      writer ?? auth.supabase,
      freshData.commodities,
    );

    return apiSuccess(
      {
        ...freshData,
        commodities: commoditiesWithHistory,
      },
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
