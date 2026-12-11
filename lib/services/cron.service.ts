import {
  addDaysToIsoDate,
  buildDeterministicExecutiveSummary,
  generateExecutiveSummaryWithGemini,
  generateMarketTrendsWithGemini,
  persistMarketTrends,
  readCachedTrendsAndSummary,
} from '@/lib/ai';
import { generateShoppingListForDate } from '@/lib/services/purchasing.service';
import { createAdminClient } from '@/lib/supabase/admin';
import type { Database } from '@/lib/supabase/database.types';
import type {
  CommodityPrice,
  DailyProcessingResult,
  FoodTrend,
  ProcessingStatus,
} from '@/lib/types';

export class CronConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CronConflictError';
  }
}

export interface DailyProcessingExecutionResult extends DailyProcessingResult {
  runId: string | null;
}

interface ForecastStageOutput {
  runId: string;
  targetDateQtyByMenu: Map<string, number>;
  totalPredictedPortions: number;
  totalEstimatedRevenue: number;
  topPredictedMenu: string;
  peakDemandDay: string;
  fallbacks: string[];
}

async function findExistingRunIdsForTargetDate(
  supabase: ReturnType<typeof createAdminClient>,
  targetDate: string,
): Promise<{
  purchaseListIds: string[];
  runIds: string[];
}> {
  const [purchaseListsRes, forecastsRes] = await Promise.all([
    supabase
      .from('purchase_lists')
      .select('id, run_id')
      .eq('purchase_date', targetDate),
    supabase
      .from('menu_forecasts')
      .select('run_id, target_date')
      .gte('target_date', targetDate),
  ]);

  if (purchaseListsRes.error) {
    throw new Error(
      `Gagal memeriksa duplikasi purchase_lists: ${purchaseListsRes.error.message}`,
    );
  }

  if (forecastsRes.error) {
    throw new Error(
      `Gagal memeriksa duplikasi menu_forecasts: ${forecastsRes.error.message}`,
    );
  }

  const purchaseListIds = (purchaseListsRes.data ?? []).map((row) => row.id);
  const runIdSet = new Set<string>();

  for (const row of purchaseListsRes.data ?? []) {
    if (row.run_id) {
      runIdSet.add(row.run_id);
    }
  }

  // Identifikasi forecast_runs yang horizon awalnya tepat di targetDate
  const minDateByRun = new Map<string, string>();
  for (const row of forecastsRes.data ?? []) {
    const existingMin = minDateByRun.get(row.run_id);
    if (!existingMin || row.target_date < existingMin) {
      minDateByRun.set(row.run_id, row.target_date);
    }
  }

  for (const [runId, minDate] of minDateByRun.entries()) {
    if (minDate.slice(0, 10) === targetDate) {
      runIdSet.add(runId);
    }
  }

  return {
    purchaseListIds,
    runIds: Array.from(runIdSet),
  };
}

async function cleanupTargetDateRecords(
  supabase: ReturnType<typeof createAdminClient>,
  purchaseListIds: string[],
  runIds: string[],
): Promise<void> {
  if (purchaseListIds.length > 0) {
    const { error: delItemsErr } = await supabase
      .from('purchase_list_items')
      .delete()
      .in('list_id', purchaseListIds);
    if (delItemsErr) {
      throw new Error(
        `Gagal membersihkan purchase_list_items lama: ${delItemsErr.message}`,
      );
    }

    const { error: delListsErr } = await supabase
      .from('purchase_lists')
      .delete()
      .in('id', purchaseListIds);
    if (delListsErr) {
      throw new Error(
        `Gagal membersihkan purchase_lists lama: ${delListsErr.message}`,
      );
    }
  }

  if (runIds.length > 0) {
    const { error: delSummaryErr } = await supabase
      .from('executive_summaries')
      .delete()
      .in('run_id', runIds);
    if (delSummaryErr) {
      throw new Error(
        `Gagal membersihkan executive_summaries lama: ${delSummaryErr.message}`,
      );
    }

    const { error: delForecastsErr } = await supabase
      .from('menu_forecasts')
      .delete()
      .in('run_id', runIds);
    if (delForecastsErr) {
      throw new Error(
        `Gagal membersihkan menu_forecasts lama: ${delForecastsErr.message}`,
      );
    }

    const { error: delRunsErr } = await supabase
      .from('forecast_runs')
      .delete()
      .in('id', runIds);
    if (delRunsErr) {
      throw new Error(
        `Gagal membersihkan forecast_runs lama: ${delRunsErr.message}`,
      );
    }
  }
}

async function runForecastingStage(
  supabase: ReturnType<typeof createAdminClient>,
  targetDate: string,
): Promise<ForecastStageOutput> {
  const fallbacks: string[] = [];

  const { data: activeMenus, error: menusError } = await supabase
    .from('menus')
    .select('id, name, price, is_active')
    .eq('is_active', true);

  if (menusError) {
    throw new Error(`Gagal memuat master menu: ${menusError.message}`);
  }

  let menus = activeMenus ?? [];
  if (menus.length === 0) {
    const { data: allMenus, error: allMenusErr } = await supabase
      .from('menus')
      .select('id, name, price, is_active');
    if (allMenusErr) {
      throw new Error(`Gagal memuat master menu: ${allMenusErr.message}`);
    }
    menus = allMenus ?? [];
  }

  if (menus.length === 0) {
    throw new Error('Master menu kosong sehingga forecasting tidak dapat dijalankan.');
  }

  const historyEndDate = addDaysToIsoDate(targetDate, -1);
  const historyStartDate = addDaysToIsoDate(targetDate, -30);
  const sevenDayStartDate = addDaysToIsoDate(targetDate, -7);

  const { data: salesRows, error: salesError } = await supabase
    .from('daily_sales')
    .select('menu_id, sale_date, quantity')
    .eq('status', 'sale')
    .gte('sale_date', historyStartDate)
    .lte('sale_date', historyEndDate);

  if (salesError) {
    throw new Error(`Gagal memuat histori penjualan: ${salesError.message}`);
  }

  const distinctHistoryDates = new Set<string>();
  const distinctLast7Dates = new Set<string>();
  const qty30ByMenu = new Map<string, number>();
  const qty7ByMenu = new Map<string, number>();

  for (const row of salesRows ?? []) {
    const dateKey = row.sale_date.slice(0, 10);
    const qty = Number(row.quantity) || 0;

    distinctHistoryDates.add(dateKey);
    qty30ByMenu.set(row.menu_id, (qty30ByMenu.get(row.menu_id) ?? 0) + qty);

    if (dateKey >= sevenDayStartDate) {
      distinctLast7Dates.add(dateKey);
      qty7ByMenu.set(row.menu_id, (qty7ByMenu.get(row.menu_id) ?? 0) + qty);
    }
  }

  const isColdStart = distinctHistoryDates.size < 28;
  const modelUsed = isColdStart
    ? 'moving_average_7d_fallback'
    : 'moving_average_7d';

  if (isColdStart) {
    fallbacks.push(
      `cold_start_moving_average_7d: Histori penjualan hanya ${distinctHistoryDates.size} hari (< 28 hari), menggunakan Moving Average 7-Hari.`,
    );
  }

  const { data: createdRun, error: runInsertError } = await supabase
    .from('forecast_runs')
    .insert({
      history_start_date: historyStartDate,
      generated_at: new Date().toISOString(),
      model_used: modelUsed,
      horizon_days: 7,
      status: 'completed',
    })
    .select('id')
    .single();

  if (runInsertError || !createdRun) {
    throw new Error(
      `Gagal menyimpan forecast_runs: ${runInsertError?.message ?? 'Unknown error'}`,
    );
  }

  const forecastRows: Database['public']['Tables']['menu_forecasts']['Insert'][] =
    [];
  const targetDateQtyByMenu = new Map<string, number>();

  let totalPredictedPortions = 0;
  let totalEstimatedRevenue = 0;
  let topPredictedMenu = '';
  let topMenuTotalQty = -1;

  for (const menu of menus) {
    const sumLast7 = qty7ByMenu.get(menu.id) ?? 0;
    const sumLast30 = qty30ByMenu.get(menu.id) ?? 0;

    let avgDailyQty = 0;
    if (distinctHistoryDates.size >= 7 && distinctLast7Dates.size > 0) {
      avgDailyQty = sumLast7 / 7;
    } else if (distinctLast7Dates.size > 0) {
      avgDailyQty = sumLast7 / distinctLast7Dates.size;
    } else if (distinctHistoryDates.size > 0) {
      avgDailyQty = sumLast30 / distinctHistoryDates.size;
    }

    const predictedQty = Math.max(0, Math.round(avgDailyQty));
    const lowerBound = Math.max(0, Math.round(predictedQty * 0.85));
    const upperBound = Math.max(0, Math.round(predictedQty * 1.15));
    const estimatedRevenue = Math.round(
      predictedQty * (Number(menu.price) || 0),
    );

    targetDateQtyByMenu.set(menu.id, predictedQty);

    if (predictedQty * 7 > topMenuTotalQty) {
      topMenuTotalQty = predictedQty * 7;
      topPredictedMenu = menu.name;
    }

    for (let dayOffset = 0; dayOffset < 7; dayOffset += 1) {
      const forecastDate = addDaysToIsoDate(targetDate, dayOffset);
      totalPredictedPortions += predictedQty;
      totalEstimatedRevenue += estimatedRevenue;

      forecastRows.push({
        run_id: createdRun.id,
        menu_id: menu.id,
        target_date: forecastDate,
        predicted_quantity: predictedQty,
        lower_bound: lowerBound,
        upper_bound: upperBound,
        estimated_revenue: estimatedRevenue,
      });
    }
  }

  if (forecastRows.length > 0) {
    const { error: forecastInsertError } = await supabase
      .from('menu_forecasts')
      .insert(forecastRows);

    if (forecastInsertError) {
      await supabase.from('forecast_runs').delete().eq('id', createdRun.id);
      throw new Error(
        `Gagal menyimpan menu_forecasts: ${forecastInsertError.message}`,
      );
    }
  }

  return {
    runId: createdRun.id,
    targetDateQtyByMenu,
    totalPredictedPortions,
    totalEstimatedRevenue,
    topPredictedMenu,
    peakDemandDay: targetDate,
    fallbacks,
  };
}

export async function runDailyProcessing(
  targetDate: string,
  forceRerun: boolean,
): Promise<DailyProcessingExecutionResult> {
  const supabase = createAdminClient();
  const fallbacksTriggered: string[] = [];

  // Cek duplikasi untuk targetDate
  const existing = await findExistingRunIdsForTargetDate(supabase, targetDate);
  const hasExisting =
    existing.purchaseListIds.length > 0 || existing.runIds.length > 0;

  if (hasExisting && !forceRerun) {
    throw new CronConflictError(
      `Daily processing untuk tanggal ${targetDate} sudah pernah dijalankan. Gunakan forceRerun: true untuk memproses ulang.`,
    );
  }

  if (hasExisting && forceRerun) {
    await cleanupTargetDateRecords(
      supabase,
      existing.purchaseListIds,
      existing.runIds,
    );
  }

  let forecastingStatus: ProcessingStatus = 'failed';
  let shoppingListStatus: ProcessingStatus = 'failed';
  let marketTrendsStatus: ProcessingStatus = 'failed';
  let executiveSummaryStatus: ProcessingStatus = 'failed';

  let forecastOutput: ForecastStageOutput | null = null;
  let commodities: CommodityPrice[] = [];
  let foodTrends: FoodTrend[] = [];

  // =========================================================
  // TAHAP 1: FORECASTING
  // =========================================================
  try {
    forecastOutput = await runForecastingStage(supabase, targetDate);
    forecastingStatus = 'success';
    fallbacksTriggered.push(...forecastOutput.fallbacks);
  } catch (error) {
    console.error('[Cron Stage 1 - Forecasting] Failed:', error);
    forecastingStatus = 'failed';
  }

  // =========================================================
  // TAHAP 2: KALKULASI BOM NETTO & DAFTAR BELANJA
  // =========================================================
  try {
    let predictedQtyByMenu = forecastOutput?.targetDateQtyByMenu;

    if (!predictedQtyByMenu || predictedQtyByMenu.size === 0) {
      const { data: fallbackForecasts, error: fallbackErr } = await supabase
        .from('menu_forecasts')
        .select('menu_id, predicted_quantity')
        .eq('target_date', targetDate);

      if (fallbackErr) {
        throw new Error(fallbackErr.message);
      }

      predictedQtyByMenu = new Map<string, number>();
      for (const row of fallbackForecasts ?? []) {
        predictedQtyByMenu.set(
          row.menu_id,
          Number(row.predicted_quantity) || 0,
        );
      }
    }

    const shoppingResult = await generateShoppingListForDate({
      supabase,
      targetDate,
      runId: forecastOutput?.runId ?? null,
      predictedQtyByMenu,
    });

    shoppingListStatus = 'success';
    fallbacksTriggered.push(...shoppingResult.fallbacks);
  } catch (error) {
    console.error('[Cron Stage 2 - Shopping List] Failed:', error);
    shoppingListStatus = 'failed';
  }

  // =========================================================
  // TAHAP 3: MARKET TRENDS (GEMINI AI + FALLBACK CACHE)
  // =========================================================
  try {
    const geminiTrends = await generateMarketTrendsWithGemini(targetDate);

    if (geminiTrends.ok) {
      const persistRes = await persistMarketTrends(
        supabase,
        geminiTrends.commodities,
        geminiTrends.foodTrends,
        targetDate,
      );

      if (persistRes.error) {
        throw new Error(persistRes.error);
      }

      commodities = geminiTrends.commodities;
      foodTrends = geminiTrends.foodTrends;
      marketTrendsStatus = 'success';
    } else {
      fallbacksTriggered.push(
        `market_trends_cached_fallback: ${geminiTrends.reason}`,
      );

      const cached = await readCachedTrendsAndSummary(supabase);
      if (!cached.ok) {
        throw new Error(cached.error);
      }

      commodities = cached.result.data.commodities;
      foodTrends = cached.result.data.foodTrends;
      marketTrendsStatus = 'success';
    }
  } catch (error) {
    console.error('[Cron Stage 3 - Market Trends] Failed:', error);
    marketTrendsStatus = 'failed';
  }

  // =========================================================
  // TAHAP 4: EXECUTIVE SUMMARY (GEMINI AI / FALLBACK TERSTRUKTUR)
  // =========================================================
  try {
    const summaryContext = {
      targetDate,
      totalPredictedPortions: forecastOutput?.totalPredictedPortions ?? 0,
      totalEstimatedRevenue: forecastOutput?.totalEstimatedRevenue ?? 0,
      topPredictedMenu: forecastOutput?.topPredictedMenu ?? '',
      peakDemandDay: forecastOutput?.peakDemandDay ?? targetDate,
      commodities,
      foodTrends,
    };

    const geminiSummary =
      await generateExecutiveSummaryWithGemini(summaryContext);

    let summaryPayload = geminiSummary.ok ? geminiSummary.summary : null;

    if (!summaryPayload) {
      if (!geminiSummary.ok) {
        fallbacksTriggered.push(
          `executive_summary_template_fallback: ${geminiSummary.reason}`,
        );
      }
      summaryPayload = buildDeterministicExecutiveSummary(summaryContext);
    }

    const summaryRowPayload = {
      summary_date: targetDate,
      headline: summaryPayload.headline,
      content: summaryPayload.content,
      summary_text: summaryPayload.content,
      action_items: summaryPayload.actionItems,
      payload: {
        headline: summaryPayload.headline,
        content: summaryPayload.content,
        actionItems: summaryPayload.actionItems,
        generatedAt: summaryPayload.generatedAt ?? new Date().toISOString(),
      },
    };

    if (forecastOutput?.runId) {
      const { error: upsertError } = await supabase
        .from('executive_summaries')
        .upsert(
          {
            run_id: forecastOutput.runId,
            ...summaryRowPayload,
          },
          { onConflict: 'run_id' },
        );

      if (upsertError) {
        throw new Error(upsertError.message);
      }
    } else {
      const { error: insertError } = await supabase
        .from('executive_summaries')
        .insert(summaryRowPayload);

      if (insertError) {
        throw new Error(insertError.message);
      }
    }

    executiveSummaryStatus = 'success';
  } catch (error) {
    console.error('[Cron Stage 4 - Executive Summary] Failed:', error);
    executiveSummaryStatus = 'failed';
  }

  return {
    targetDate,
    runId: forecastOutput?.runId ?? null,
    forecasting: forecastingStatus,
    shoppingList: shoppingListStatus,
    marketTrends: marketTrendsStatus,
    executiveSummary: executiveSummaryStatus,
    fallbacksTriggered,
  };
}
