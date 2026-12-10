import { NextRequest } from 'next/server';
import { apiError, apiSuccess, requireRole } from '@/lib/api-helpers';
import type {
  DailyForecast,
  ForecastingData,
  ForecastingSummary,
  MenuForecast,
} from '@/lib/types';
import { validateForecastingQuery } from '@/lib/validations/forecasting.schema';

type JoinedMenu = {
  id: string;
  name: string;
};

type MenuForecastRow = {
  id: string;
  menu_id: string;
  target_date: string;
  predicted_quantity: number;
  lower_bound: number;
  upper_bound: number;
  estimated_revenue: number;
  menus: JoinedMenu | JoinedMenu[] | null;
};

function computeForecastSummary(forecasts: DailyForecast[]): ForecastingSummary {
  if (forecasts.length === 0) {
    return {
      peakDemandDay: '',
      topPredictedMenu: '',
      expectedRevenueTrend: 0,
    };
  }

  let peakDemandDay = forecasts[0].date;
  let peakDemandQty = -1;

  const menuTotals = new Map<string, { name: string; quantity: number }>();
  const dailyRevenues: number[] = [];

  for (const day of forecasts) {
    let dayQty = 0;
    let dayRev = 0;

    for (const item of day.items) {
      dayQty += item.predictedQuantity;
      dayRev += item.estimatedRevenue;

      const existing = menuTotals.get(item.menuId);
      if (existing) {
        existing.quantity += item.predictedQuantity;
      } else {
        menuTotals.set(item.menuId, {
          name: item.menuName,
          quantity: item.predictedQuantity,
        });
      }
    }

    if (dayQty > peakDemandQty) {
      peakDemandQty = dayQty;
      peakDemandDay = day.date;
    }

    dailyRevenues.push(dayRev);
  }

  let topPredictedMenu = '';
  let topMenuQty = -1;
  for (const entry of menuTotals.values()) {
    if (entry.quantity > topMenuQty) {
      topMenuQty = entry.quantity;
      topPredictedMenu = entry.name;
    }
  }

  let expectedRevenueTrend = 0;
  if (dailyRevenues.length >= 2) {
    const mid = Math.floor(dailyRevenues.length / 2);
    const firstHalf = dailyRevenues.slice(0, mid);
    const secondHalf = dailyRevenues.slice(mid);

    const avgFirst =
      firstHalf.reduce((sum, val) => sum + val, 0) / firstHalf.length;
    const avgSecond =
      secondHalf.reduce((sum, val) => sum + val, 0) / secondHalf.length;

    if (avgFirst > 0) {
      expectedRevenueTrend = Number(
        (((avgSecond - avgFirst) / avgFirst) * 100).toFixed(2),
      );
    }
  }

  return {
    peakDemandDay,
    topPredictedMenu,
    expectedRevenueTrend,
  };
}

export async function GET(request: NextRequest) {
  const auth = await requireRole(['owner']);

  if (auth.error) {
    return auth.error;
  }

  const rawDays = request.nextUrl.searchParams.get('days');
  const validation = validateForecastingQuery({
    days: rawDays ?? undefined,
  });

  if (!validation.success) {
    const details = validation.error.issues.map((issue) => ({
      field: issue.path.join('.') || undefined,
      message: issue.message,
    }));

    return apiError(
      'VALIDATION_ERROR',
      'Parameter query forecasting tidak valid.',
      422,
      details,
    );
  }

  const { days } = validation.data;

  try {
    const { data: latestRun, error: runError } = await auth.supabase
      .from('forecast_runs')
      .select('id, generated_at, model_used, horizon_days')
      .order('generated_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (runError) {
      console.error('[GET /api/forecasting] Run query error:', runError);
      return apiError(
        'INTERNAL_ERROR',
        'Gagal mengambil riwayat proses forecasting.',
        500,
      );
    }

    if (!latestRun) {
      const emptyData: ForecastingData = {
        generatedAt: new Date().toISOString(),
        modelUsed: 'Belum tersedia',
        periodDays: days,
        forecasts: [],
        summary: computeForecastSummary([]),
      };

      return apiSuccess(
        emptyData,
        'Data forecasting belum tersedia',
        200,
        {
          isFallback: true,
          fallbackReason: 'Proses forecasting belum pernah dijalankan.',
        },
      );
    }

    const { data: forecastRows, error: rowsError } = await auth.supabase
      .from('menu_forecasts')
      .select(
        'id, menu_id, target_date, predicted_quantity, lower_bound, upper_bound, estimated_revenue, menus!inner(id, name)',
      )
      .eq('run_id', latestRun.id)
      .order('target_date', { ascending: true });

    if (rowsError) {
      console.error('[GET /api/forecasting] Forecasts query error:', rowsError);
      return apiError(
        'INTERNAL_ERROR',
        'Gagal mengambil detail prediksi permintaan menu.',
        500,
      );
    }

    const rows = (forecastRows ?? []) as unknown as MenuForecastRow[];

    const groupedByDate = new Map<string, MenuForecast[]>();

    for (const row of rows) {
      const menu = Array.isArray(row.menus) ? row.menus[0] : row.menus;
      if (!menu) continue;

      const dateKey = row.target_date.slice(0, 10);
      const item: MenuForecast = {
        menuId: row.menu_id,
        menuName: menu.name,
        predictedQuantity: Number(row.predicted_quantity) || 0,
        lowerBound: Number(row.lower_bound) || 0,
        upperBound: Number(row.upper_bound) || 0,
        estimatedRevenue: Number(row.estimated_revenue) || 0,
      };

      const existing = groupedByDate.get(dateKey);
      if (existing) {
        existing.push(item);
      } else {
        groupedByDate.set(dateKey, [item]);
      }
    }

    const forecasts: DailyForecast[] = Array.from(groupedByDate.entries())
      .sort(([dateA], [dateB]) => dateA.localeCompare(dateB))
      .slice(0, days)
      .map(([date, items]) => ({
        date,
        items,
      }));

    if (forecasts.length === 0) {
      const emptyData: ForecastingData = {
        generatedAt: latestRun.generated_at,
        modelUsed: latestRun.model_used,
        periodDays: days,
        forecasts: [],
        summary: computeForecastSummary([]),
      };

      return apiSuccess(
        emptyData,
        'Data detail forecasting belum tersedia',
        200,
        {
          isFallback: true,
          fallbackReason:
            'Belum ada baris prediksi menu untuk proses forecasting terbaru.',
        },
      );
    }

    const responseData: ForecastingData = {
      generatedAt: latestRun.generated_at,
      modelUsed: latestRun.model_used,
      periodDays: days,
      forecasts,
      summary: computeForecastSummary(forecasts),
    };

    return apiSuccess(responseData, 'Data forecasting berhasil diambil', 200, {
      isFallback: false,
    });
  } catch (error) {
    console.error('[GET /api/forecasting] Unexpected error:', error);

    return apiError(
      'INTERNAL_ERROR',
      'Terjadi kesalahan server saat mengambil data forecasting.',
      500,
    );
  }
}
