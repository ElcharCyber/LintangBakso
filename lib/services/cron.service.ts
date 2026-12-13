import { readFile } from 'node:fs/promises';
import path from 'node:path';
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

type JsonForecastEntry = {
  date: string;
  item_name: string;
  model_used: string;
  forecast_mean: number;
  p80_daily_share: number;
  p90_daily_share: number;
  is_inactive: boolean;
};

async function loadForecastJsonByItem() {
  const byItem = new Map<string, JsonForecastEntry[]>();
  try {
    const jsonPath = path.resolve(process.cwd(), 'public/demo/forecast_7_days_v4.json');
    const raw = await readFile(jsonPath, 'utf8');
    const cleaned = raw.replace(/^\uFEFF/, '').trim();
    const parsed = JSON.parse(cleaned);
    const rows = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed?.data)
        ? parsed.data
        : Array.isArray(parsed?.forecasts)
          ? parsed.forecasts
          : [];

    for (const r of rows) {
      const itemName = String(r?.item_name ?? '').trim();
      if (!itemName) continue;
      const key = itemName.toLowerCase();
      const dateStr = String(r?.date ?? '').slice(0, 10);
      const modelStr = String(r?.model_used ?? 'SARIMAX').trim();
      const inactiveFlag =
        String(r?.is_inactive ?? '').toLowerCase() === 'true' ||
        modelStr.toLowerCase().startsWith('inactive');

      const entry: JsonForecastEntry = {
        date: dateStr,
        item_name: itemName,
        model_used: modelStr,
        forecast_mean: Number(r?.forecast_mean) || 0,
        p80_daily_share: Number(r?.p80_daily_share) || 0,
        p90_daily_share: Number(r?.p90_daily_share) || 0,
        is_inactive: inactiveFlag,
      };

      const existing = byItem.get(key) ?? [];
      existing.push(entry);
      byItem.set(key, existing);
    }
  } catch (err) {
    console.warn('[Forecasting] Gagal membaca forecast_7_days_v4.json, pakai fallback:', err);
  }
  return byItem;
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

  const PAGE_SIZE = 1000;
  type HistorySaleRow = {
    menu_id: string;
    sale_date: string;
    quantity: number;
  };
  const salesRows: HistorySaleRow[] = [];
  let from = 0;
  let salesError: { message: string } | null = null;

  while (true) {
    const { data: batch, error: batchError } = await supabase
      .from('daily_sales')
      .select('menu_id, sale_date, quantity')
      .eq('status', 'sale')
      .gte('sale_date', historyStartDate)
      .lte('sale_date', historyEndDate)
      .order('sale_date', { ascending: true })
      .order('id', { ascending: true })
      .range(from, from + PAGE_SIZE - 1);

    if (batchError) {
      salesError = batchError;
      break;
    }

    const rows = (batch ?? []) as HistorySaleRow[];
    salesRows.push(...rows);

    if (rows.length < PAGE_SIZE) {
      break;
    }

    from += PAGE_SIZE;
  }

  if (salesError) {
    throw new Error(`Gagal memuat histori penjualan: ${salesError.message}`);
  }

  const distinctHistoryDates = new Set<string>();
  const distinctLast7Dates = new Set<string>();
  const distinctDowDates = new Map<number, Set<string>>();
  const qty30ByMenu = new Map<string, number>();
  const qty7ByMenu = new Map<string, number>();
  const qtyByMenuAndDow = new Map<string, number>();

  for (const row of salesRows ?? []) {
    const dateKey = row.sale_date.slice(0, 10);
    const qty = Number(row.quantity) || 0;
    const dow = new Date(`${dateKey}T00:00:00Z`).getUTCDay();

    distinctHistoryDates.add(dateKey);
    qty30ByMenu.set(row.menu_id, (qty30ByMenu.get(row.menu_id) ?? 0) + qty);

    let dowDates = distinctDowDates.get(dow);
    if (!dowDates) {
      dowDates = new Set<string>();
      distinctDowDates.set(dow, dowDates);
    }
    dowDates.add(dateKey);

    const menuDowKey = `${row.menu_id}::${dow}`;
    qtyByMenuAndDow.set(
      menuDowKey,
      (qtyByMenuAndDow.get(menuDowKey) ?? 0) + qty,
    );

    if (dateKey >= sevenDayStartDate) {
      distinctLast7Dates.add(dateKey);
      qty7ByMenu.set(row.menu_id, (qty7ByMenu.get(row.menu_id) ?? 0) + qty);
    }
  }

  const isColdStart = distinctHistoryDates.size < 28;
  const jsonForecastByItem = await loadForecastJsonByItem();
  let usedJsonAny = false;
  let usedFallbackAny = false;

  const initialModelUsed =
    jsonForecastByItem.size > 0
      ? 'SARIMAX'
      : isColdStart
        ? 'dow_moving_average_fallback'
        : 'dow_moving_average';

  if (isColdStart && jsonForecastByItem.size === 0) {
    fallbacks.push(
      `cold_start_dow_moving_average: Histori penjualan hanya ${distinctHistoryDates.size} hari (< 28 hari), menggunakan rata-rata hari dalam sepekan dengan fallback rata-rata harian.`,
    );
  }

  const { data: createdRun, error: runInsertError } = await supabase
    .from('forecast_runs')
    .insert({
      history_start_date: historyStartDate,
      generated_at: new Date().toISOString(),
      model_used: initialModelUsed,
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
  const menuTotalForecastQty = new Map<string, number>();

  let totalPredictedPortions = 0;
  let totalEstimatedRevenue = 0;
  let topPredictedMenu = '';
  let peakDemandDay = targetDate;
  let peakDayQty = -1;

  for (let dayOffset = 0; dayOffset < 7; dayOffset += 1) {
    const forecastDate = addDaysToIsoDate(targetDate, dayOffset);
    const forecastDow = new Date(`${forecastDate}T00:00:00Z`).getUTCDay();
    const dowDayCount = distinctDowDates.get(forecastDow)?.size ?? 0;

    let dailyPortions = 0;

    for (const menu of menus) {
      const normalizedMenuName = String(menu.name ?? '').trim().toLowerCase();
      const itemEntries = jsonForecastByItem.get(normalizedMenuName);

      let predictedQty = 0;
      let lowerBound = 0;
      let upperBound = 0;

      if (itemEntries && itemEntries.length > 0) {
        const matchedByDow =
          itemEntries.find((e) => {
            if (!/^\d{4}-\d{2}-\d{2}$/.test(e.date)) return false;
            return new Date(`${e.date}T00:00:00Z`).getUTCDay() === forecastDow;
          }) ?? itemEntries[dayOffset % itemEntries.length];

        usedJsonAny = true;

        if (matchedByDow.is_inactive) {
          predictedQty = 0;
          lowerBound = 0;
          upperBound = 0;
        } else {
          predictedQty = Math.max(0, Math.round(matchedByDow.forecast_mean));
          const rawLower =
            matchedByDow.p80_daily_share > 0
              ? matchedByDow.p80_daily_share
              : predictedQty * 0.85;
          const rawUpper =
            matchedByDow.p90_daily_share > 0
              ? matchedByDow.p90_daily_share
              : predictedQty * 1.15;
          lowerBound = Math.max(0, Math.round(rawLower));
          upperBound = Math.max(lowerBound, Math.round(rawUpper));
        }
      } else {
        usedFallbackAny = true;
        if (dayOffset === 0) {
          fallbacks.push(`json_forecast_missing:${menu.name}`);
        }

        const sumLast7 = qty7ByMenu.get(menu.id) ?? 0;
        const sumLast30 = qty30ByMenu.get(menu.id) ?? 0;
        const sumForDow = qtyByMenuAndDow.get(`${menu.id}::${forecastDow}`) ?? 0;

        let baseAvgDailyQty = 0;
        if (distinctHistoryDates.size >= 7 && distinctLast7Dates.size > 0) {
          baseAvgDailyQty = sumLast7 / 7;
        } else if (distinctLast7Dates.size > 0) {
          baseAvgDailyQty = sumLast7 / distinctLast7Dates.size;
        } else if (distinctHistoryDates.size > 0) {
          baseAvgDailyQty = sumLast30 / distinctHistoryDates.size;
        }

        const avgDailyQty =
          dowDayCount > 0 ? sumForDow / dowDayCount : baseAvgDailyQty;

        predictedQty = Math.max(0, Math.round(avgDailyQty));
        lowerBound = Math.max(0, Math.round(predictedQty * 0.85));
        upperBound = Math.max(0, Math.round(predictedQty * 1.15));
      }

      const estimatedRevenue = Math.round(
        predictedQty * (Number(menu.price) || 0),
      );

      if (dayOffset === 0) {
        targetDateQtyByMenu.set(menu.id, predictedQty);
      }

      menuTotalForecastQty.set(
        menu.id,
        (menuTotalForecastQty.get(menu.id) ?? 0) + predictedQty,
      );

      dailyPortions += predictedQty;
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

    if (dailyPortions > peakDayQty) {
      peakDayQty = dailyPortions;
      peakDemandDay = forecastDate;
    }
  }

  let topMenuTotalQty = -1;
  for (const menu of menus) {
    const qtySum = menuTotalForecastQty.get(menu.id) ?? 0;
    if (qtySum > topMenuTotalQty) {
      topMenuTotalQty = qtySum;
      topPredictedMenu = menu.name;
    }
  }

  const finalModelUsed = usedJsonAny
    ? usedFallbackAny
      ? 'SARIMAX + dow_moving_average_fallback'
      : 'SARIMAX'
    : isColdStart
      ? 'dow_moving_average_fallback'
      : 'dow_moving_average';

  if (finalModelUsed !== initialModelUsed) {
    await supabase
      .from('forecast_runs')
      .update({ model_used: finalModelUsed })
      .eq('id', createdRun.id);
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
    peakDemandDay,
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
