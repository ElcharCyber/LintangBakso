import { NextRequest } from 'next/server';
import {
  attachCommodityPriceHistory,
  buildEmptyTrendsFallback,
  fetchMarketTrendsFromAIService,
  generateExecutiveSummaryWithGemini,
  generateMarketTrendsWithGemini,
  getJakartaDateString,
  persistMarketTrends,
  readCachedTrendsAndSummary,
} from '@/lib/ai';
import { apiError, apiSuccess, requireRole } from '@/lib/api-helpers';
import { createAdminClient } from '@/lib/supabase/admin';
import type { MarketTrendsData } from '@/lib/types';
import { validateTrendsQuery } from '@/lib/validations/trends.schema';

function getTrendWriter(
  authSupabase: Awaited<ReturnType<typeof requireRole>>['supabase'],
) {
  if (!authSupabase) return null;

  try {
    return createAdminClient();
  } catch (error) {
    console.warn(
      '[GET /api/trends] Admin client unavailable; using authenticated client:',
      error instanceof Error ? error.message : error,
    );
    return authSupabase;
  }
}

async function ensureExecutiveSummary(
  data: MarketTrendsData,
  targetDate: string,
): Promise<MarketTrendsData> {
  const hasSummary =
    data.executiveSummary.content.trim().length > 0 ||
    data.executiveSummary.actionItems.length > 0;

  if (hasSummary) return data;

  const generatedSummary = await generateExecutiveSummaryWithGemini({
    targetDate,
    totalPredictedPortions: 0,
    totalEstimatedRevenue: 0,
    topPredictedMenu: '',
    peakDemandDay: '',
    commodities: data.commodities,
    foodTrends: data.foodTrends,
  });

  if (!generatedSummary.ok) {
    console.warn(
      '[GET /api/trends] Executive summary generation failed:',
      generatedSummary.reason,
    );
    return data;
  }

  return {
    ...data,
    executiveSummary: generatedSummary.summary,
  };
}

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
    const cached = cachedResponse.ok
      ? cachedResponse.result
      : {
        data: buildEmptyTrendsFallback(),
        hasAnyData: false,
        isStale: true,
        latestCreatedAt: null,
      };

    if (!cachedResponse.ok) {
      console.warn(
        '[GET /api/trends] Cache read failed; continuing with AI refresh:',
        cachedResponse.error,
      );
    }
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
    const writer = getTrendWriter(auth.supabase);

    // 1. Jika Python AI Service (AI_BASE_URL / NEXT_PUBLIC_AI_API_URL) tersedia, coba ambil dari sana terlebih dahulu.
    const aiServiceResult = await fetchMarketTrendsFromAIService();
    const aiServiceHasData =
      aiServiceResult.ok &&
      (aiServiceResult.data.commodities.length > 0 ||
        aiServiceResult.data.foodTrends.length > 0 ||
        aiServiceResult.data.executiveSummary.content.trim().length > 0 ||
        aiServiceResult.data.executiveSummary.actionItems.length > 0);

    if (aiServiceHasData) {
      const integratedData = await ensureExecutiveSummary(
        aiServiceResult.data,
        todayJakarta,
      );

      await persistTrendsAndSummary(writer, integratedData, todayJakarta);
      const commoditiesWithHistory = await attachCommodityPriceHistory(
        writer ?? auth.supabase,
        integratedData.commodities,
      );

      return apiSuccess(
        {
          ...integratedData,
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

    // 2. Gunakan Gemini REST API jika AI Service tidak dikonfigurasi,
    // gagal, atau cache-nya kosong.
    const geminiResult = await generateMarketTrendsWithGemini(todayJakarta);

    if (!geminiResult.ok) {
      const fallbackData = cached.hasAnyData
        ? cached.data
        : buildEmptyTrendsFallback();

      const fallbackReasons = [
        aiServiceResult.ok
          ? 'Cache AI Service tidak memiliki data tren.'
          : aiServiceResult.configured
            ? aiServiceResult.reason
            : null,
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

    const freshData = await ensureExecutiveSummary(
      {
      commodities: geminiResult.commodities,
      foodTrends: geminiResult.foodTrends,
      executiveSummary: geminiResult.executiveSummary,
      },
      todayJakarta,
    );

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
