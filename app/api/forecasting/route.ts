import { NextRequest, NextResponse } from 'next/server';

import { createClient } from '@/lib/supabase/server';
import type {
  DailyForecast,
  ForecastingData,
  MenuForecast,
} from '@/lib/types';

type DbRow = Record<string, unknown>;

function toNumber(value: unknown, fallback = 0): number {
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}

function toStringValue(value: unknown, fallback = ''): string {
  return typeof value === 'string' && value.trim() ? value : fallback;
}

function getRowDate(row: DbRow): string {
  const raw =
    toStringValue(row.forecast_date) ||
    toStringValue(row.target_date) ||
    toStringValue(row.date) ||
    toStringValue(row.created_at);

  return raw ? raw.slice(0, 10) : '';
}

export async function GET(request: NextRequest) {
  try {
    const daysParam = Number(request.nextUrl.searchParams.get('days') ?? '7');
    const days =
      Number.isFinite(daysParam) && daysParam > 0
        ? Math.min(Math.floor(daysParam), 30)
        : 7;

    const supabase = await createClient();

    const { data: runRows, error: runError } = await supabase
      .from('forecast_runs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(1);

    if (runError) {
      throw new Error(`Gagal membaca tabel forecast_runs: ${runError.message}`);
    }

    const latestRun = (runRows?.[0] as DbRow | undefined) ?? null;

    let forecastRows: DbRow[] = [];

    if (latestRun?.id) {
      const { data: byForecastRunId, error: err1 } = await supabase
        .from('menu_forecasts')
        .select('*')
        .eq('forecast_run_id', latestRun.id);

      if (!err1 && byForecastRunId && byForecastRunId.length > 0) {
        forecastRows = byForecastRunId as DbRow[];
      } else {
        const { data: byRunId, error: err2 } = await supabase
          .from('menu_forecasts')
          .select('*')
          .eq('run_id', latestRun.id);

        if (!err2 && byRunId && byRunId.length > 0) {
          forecastRows = byRunId as DbRow[];
        }
      }
    }

    if (forecastRows.length === 0) {
      const { data: fallbackRows, error: fallbackError } = await supabase
        .from('menu_forecasts')
        .select('*')
        .limit(days * 20);

      if (fallbackError) {
        throw new Error(
          `Gagal membaca tabel menu_forecasts: ${fallbackError.message}`,
        );
      }

      forecastRows = (fallbackRows as DbRow[] | null) ?? [];
    }

    const menuIds = Array.from(
      new Set(
        forecastRows
          .map((row) => toStringValue(row.menu_id))
          .filter(Boolean),
      ),
    );

    const menuMap = new Map<string, { name: string; price: number }>();

    if (menuIds.length > 0) {
      const { data: menus } = await supabase
        .from('menus')
        .select('id, name, price')
        .in('id', menuIds);

      if (Array.isArray(menus)) {
        for (const menu of menus as DbRow[]) {
          const id = toStringValue(menu.id);
          if (id) {
            menuMap.set(id, {
              name: toStringValue(menu.name, 'Menu'),
              price: toNumber(menu.price, 0),
            });
          }
        }
      }
    }

    const grouped = new Map<string, MenuForecast[]>();

    for (const row of forecastRows) {
      const date = getRowDate(row);
      if (!date) continue;

      const menuId =
        toStringValue(row.menu_id) || toStringValue(row.id) || 'unknown';
      const menuInfo = menuMap.get(menuId);
      const predictedQuantity = Math.round(
        toNumber(
          row.predicted_quantity ??
            row.predicted_qty ??
            row.forecast_rounded ??
            row.forecast ??
            row.quantity,
          0,
        ),
      );
      const lowerBound = Math.round(
        toNumber(row.lower_bound ?? row.yhat_lower ?? row.ci_lower, predictedQuantity),
      );
      const upperBound = Math.round(
        toNumber(row.upper_bound ?? row.yhat_upper ?? row.ci_upper, predictedQuantity),
      );
      const estimatedRevenue = toNumber(
        row.estimated_revenue ?? row.estimated_sales_rp,
        predictedQuantity * (menuInfo?.price ?? 0),
      );

      const item: MenuForecast = {
        menuId,
        menuName:
          toStringValue(row.menu_name) ||
          toStringValue(row.item_name) ||
          menuInfo?.name ||
          `Menu ${menuId}`,
        predictedQuantity,
        lowerBound,
        upperBound,
        estimatedRevenue,
      };

      const existing = grouped.get(date) ?? [];
      existing.push(item);
      grouped.set(date, existing);
    }

    const forecasts: DailyForecast[] = Array.from(grouped.entries())
      .sort(([dateA], [dateB]) => dateA.localeCompare(dateB))
      .slice(0, days)
      .map(([date, items]) => ({
        date,
        items,
      }));

    const generatedAt =
      toStringValue(latestRun?.generated_at) ||
      toStringValue(latestRun?.created_at) ||
      new Date().toISOString();

    const modelUsed =
      toStringValue(latestRun?.model_used) ||
      toStringValue(latestRun?.model_name) ||
      (forecasts.length > 0 ? 'Prophet / AI' : 'Belum tersedia');

    const isFallback = Boolean(latestRun?.is_fallback);

    const payload: ForecastingData = {
      generatedAt,
      modelUsed,
      periodDays: toNumber(
        latestRun?.period_days ?? latestRun?.horizon_days,
        days,
      ),
      forecasts,
    };

    return NextResponse.json({
      success: true,
      message: 'Data forecasting berhasil diambil.',
      data: payload,
      meta: {
        timestamp: generatedAt,
        isFallback,
        fallbackReason: toStringValue(latestRun?.fallback_reason) || undefined,
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        message:
          error instanceof Error
            ? error.message
            : 'Gagal mengambil data forecasting dari Supabase.',
      },
      { status: 500 },
    );
  }
}
