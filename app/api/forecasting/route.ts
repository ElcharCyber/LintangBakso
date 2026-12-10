
import { NextResponse } from 'next/server';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

interface ForecastRow {
  date: string;
  item_name: string;
  model_used: string;
  forecast_mean: string | number;
  p80_daily_share: string | number;
  p90_daily_share: string | number;
  weekly_p80_ceil: string | number;
  weekly_p90_ceil: string | number;
  is_inactive: string | boolean;
}

function toNumber(value: string | number): number {
  const result = Number(value);
  return Number.isFinite(result) ? result : 0;
}

function isInactive(value: string | boolean): boolean {
  return value === true || String(value).toLowerCase() === 'true';
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const days = Number(searchParams.get('days') ?? 7);

    if (!Number.isInteger(days) || days < 1 || days > 7) {
      return NextResponse.json(
        {
          success: false,
          message: 'Parameter days harus berupa bilangan bulat antara 1 dan 7.',
          error: { code: 'VALIDATION_ERROR' },
        },
        { status: 422 },
      );
    }

    const filePath = path.join(
      process.cwd(),
      'public',
      'demo',
      'forecast_7_days_v4.json',
    );

    const rawData = await readFile(filePath, 'utf8');

    // Menghapus UTF-8 BOM jika ada.
    const cleanData = rawData.replace(/^\uFEFF/, '');

    const rows = JSON.parse(cleanData) as ForecastRow[];

    if (!Array.isArray(rows)) {
      throw new Error('Format dataset forecasting harus berupa array.');
    }

    const dates = [...new Set(rows.map((row) => row.date))]
      .sort()
      .slice(0, days);

    const selectedRows = rows.filter((row) => dates.includes(row.date));

    const forecasts = dates.map((date) => ({
      date,
      items: selectedRows
        .filter((row) => row.date === date)
        .map((row) => ({
          menuName: row.item_name,
          predictedQuantity: toNumber(row.forecast_mean),
          p80DailyShare: toNumber(row.p80_daily_share),
          p90DailyShare: toNumber(row.p90_daily_share),
          weeklyP80Ceil: toNumber(row.weekly_p80_ceil),
          weeklyP90Ceil: toNumber(row.weekly_p90_ceil),
          isInactive: isInactive(row.is_inactive),
          modelUsed: row.model_used,
        })),
    }));

    const timestamp = new Date().toISOString();

    return NextResponse.json({
      success: true,
      message: 'Data demo forecasting Data Science berhasil diambil.',
      data: {
        generatedAt: null,
        modelUsed: selectedRows[0]?.model_used ?? 'Unknown',
        periodDays: dates.length,
        forecasts,
      },
      meta: {
        timestamp,
        isFallback: true,
        fallbackReason: 'Menggunakan dataset demo Data Science lokal.',
      },
    });
  } catch (error) {
    console.error('[API Forecasting]', error);

    return NextResponse.json(
      {
        success: false,
        message: 'Gagal membaca dataset forecasting.',
        error: { code: 'INTERNAL_ERROR' },
      },
      { status: 500 },
    );
  }
}
