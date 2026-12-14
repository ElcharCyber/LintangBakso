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

type ExecutiveSummary = MarketTrendsData['executiveSummary'];

// Data yang umurnya kurang dari ini tidak akan di-refresh ulang lewat Gemini,
// kecuali dipaksa dengan ?force=true.
const REFRESH_COOLDOWN_MS = 30 * 60 * 1000; // 30 menit

// Rem darurat: setelah Gemini membalas 429, jangan panggil lagi selama durasi ini.
const GEMINI_BLOCK_MS = 60 * 1000; // 1 menit
let geminiBlockedUntil = 0; // level modul, berlaku per instance server

function isGeminiBlocked() {
  return Date.now() < geminiBlockedUntil;
}

function blockGeminiIfRateLimited(reason: string | undefined | null) {
  if (reason && /429|quota|rate.?limit|RESOURCE_EXHAUSTED/i.test(reason)) {
    geminiBlockedUntil = Date.now() + GEMINI_BLOCK_MS;
  }
}

function hasSummaryContent(summary: ExecutiveSummary | undefined | null) {
  if (!summary) return false;
  return (
    summary.content.trim().length > 0 || summary.actionItems.length > 0
  );
}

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
  cachedSummary?: ExecutiveSummary,
): Promise<{ data: MarketTrendsData; summaryError: string | null }> {
  if (hasSummaryContent(data.executiveSummary)) {
    return { data, summaryError: null };
  }

  // Fallback: pakai ringkasan lama dari cache kalau ada.
  const withCachedSummary =
    cachedSummary && hasSummaryContent(cachedSummary)
      ? { ...data, executiveSummary: cachedSummary }
      : data;

  if (isGeminiBlocked()) {
    return {
      data: withCachedSummary,
      summaryError:
        'Gemini sedang dibatasi sementara (kuota/rate limit). Coba lagi sebentar lagi.',
    };
  }

  const generated = await generateExecutiveSummaryWithGemini({
    targetDate,
    totalPredictedPortions: 0,
    totalEstimatedRevenue: 0,
    topPredictedMenu: '',
    peakDemandDay: '',
    commodities: data.commodities,
    foodTrends: data.foodTrends,
  });

  if (!generated.ok) {
    console.warn(
      '[GET /api/trends] Executive summary generation failed:',
      generated.reason,
    );
    blockGeminiIfRateLimited(generated.reason);

    return { data: withCachedSummary, summaryError: generated.reason };
  }

  return {
    data: { ...data, executiveSummary: generated.summary },
    summaryError: null,
  };
}

async function persistTrendsAndSummary(
  supabase:
    | ReturnType<typeof createAdminClient>
    | Awaited<ReturnType<typeof requireRole>>['supabase'],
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

  await persistExecutiveSummary(supabase, data, trendDate);
}

async function persistExecutiveSummary(
  supabase:
    | ReturnType<typeof createAdminClient>
    | Awaited<ReturnType<typeof requireRole>>['supabase'],
  data: MarketTrendsData,
  trendDate: string,
) {
  if (!supabase) return;

  // Jangan menyimpan baris ringkasan kosong.
  if (!hasSummaryContent(data.executiveSummary)) return;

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

function summaryMeta(
  summaryError: string | null,
  data: MarketTrendsData,
): Record<string, unknown> {
  if (summaryError && !hasSummaryContent(data.executiveSummary)) {
    return { summaryUnavailable: true, summaryReason: summaryError };
  }
  if (summaryError) {
    // Ringkasan gagal dibuat ulang, tapi ringkasan lama dari cache masih dipakai.
    return { summaryStale: true, summaryReason: summaryError };
  }
  return {};
}

export async function GET(request: NextRequest) {
  const auth = await requireRole(['owner']);

  if (auth.error) {
    return auth.error;
  }

  const rawRefresh = request.nextUrl.searchParams.get('refresh');
  const force =
    request.nextUrl.searchParams.get('force') === 'true' ||
    request.nextUrl.searchParams.get('force_refresh') === 'true';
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

    const cachedHasSummary = hasSummaryContent(cached.data.executiveSummary);
    const cachedAgeMs = cached.latestCreatedAt
      ? Date.now() - new Date(cached.latestCreatedAt).getTime()
      : Number.POSITIVE_INFINITY;

    // refresh=true dari frontend tidak lagi otomatis menembus cache.
    // Refresh hanya terjadi jika: belum ada data, dipaksa (force=true),
    // atau data butuh refresh DAN sudah lewat masa cooldown.
    const shouldRefresh =
      !cached.hasAnyData ||
      force ||
      ((refresh || cached.isStale || !cachedHasSummary) &&
        cachedAgeMs > REFRESH_COOLDOWN_MS);

    // Tren sudah ada di cache tapi ringkasannya kosong: cukup buat ringkasan saja
    // (1 panggilan Gemini), tanpa mengulang pembuatan tren dan tanpa menunggu cooldown.
    // Kalau Gemini sedang diblokir karena 429, ensureExecutiveSummary tidak memanggilnya.
    if (!shouldRefresh && cached.hasAnyData && !cachedHasSummary) {
      const summaryDate = getJakartaDateString(0);
      const { data: withSummary, summaryError } = await ensureExecutiveSummary(
        cached.data,
        summaryDate,
      );

      if (hasSummaryContent(withSummary.executiveSummary)) {
        await persistExecutiveSummary(
          getTrendWriter(auth.supabase),
          withSummary,
          summaryDate,
        );
      }

      return apiSuccess(
        withSummary,
        'Data market trends berhasil diambil',
        200,
        { isFallback: false, ...summaryMeta(summaryError, withSummary) },
      );
    }

    if (!shouldRefresh) {
      return apiSuccess(
        cached.data,
        'Data market trends berhasil diambil',
        200,
        {
          isFallback: false,
          ...(!cachedHasSummary
            ? {
                summaryUnavailable: true,
                summaryReason:
                  'Ringkasan AI belum tersedia. Akan dicoba lagi pada refresh berikutnya.',
              }
            : {}),
        },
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
      const { data: integratedData, summaryError } =
        await ensureExecutiveSummary(
          aiServiceResult.data,
          todayJakarta,
          cached.data.executiveSummary,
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
          ...summaryMeta(summaryError, integratedData),
        },
      );
    }

    // 2. Gunakan Gemini REST API jika AI Service tidak dikonfigurasi,
    // gagal, atau cache-nya kosong.
    const geminiResult = isGeminiBlocked()
      ? ({
          ok: false,
          reason:
            'Gemini sedang dibatasi sementara (kuota/rate limit). Menampilkan data cache.',
        } as const)
      : await generateMarketTrendsWithGemini(todayJakarta);

    if (!geminiResult.ok) {
      blockGeminiIfRateLimited(geminiResult.reason);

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
          ...(!hasSummaryContent(fallbackData.executiveSummary)
            ? {
                summaryUnavailable: true,
                summaryReason: geminiResult.reason,
              }
            : {}),
        },
      );
    }

    const { data: freshData, summaryError } = await ensureExecutiveSummary(
      {
        commodities: geminiResult.commodities,
        foodTrends: geminiResult.foodTrends,
        executiveSummary: geminiResult.executiveSummary,
      },
      todayJakarta,
      cached.data.executiveSummary,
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
      { isFallback: false, ...summaryMeta(summaryError, freshData) },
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