import { NextResponse } from 'next/server';

import { createClient } from '@/lib/supabase/server';
import type {
  CommodityPrice,
  ExecutiveSummary,
  FoodTrend,
  MarketTrendsData,
} from '@/lib/types';

type DbRow = Record<string, unknown>;

function toStringValue(value: unknown, fallback = ''): string {
  return typeof value === 'string' && value.trim() ? value : fallback;
}

function toNullableNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

function parseActionItems(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw
      .map((item) => (typeof item === 'string' ? item.trim() : String(item)))
      .filter(Boolean);
  }

  if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.map((item) => String(item).trim()).filter(Boolean);
      }
    } catch {
      return raw
        .split('\n')
        .map((line) => line.replace(/^[-*•]\s*/, '').trim())
        .filter(Boolean);
    }
  }

  return [];
}

function getRowTimestamp(row: DbRow): string {
  return (
    toStringValue(row.date) ||
    toStringValue(row.trend_date) ||
    toStringValue(row.created_at) ||
    ''
  );
}

export async function GET() {
  try {
    const supabase = await createClient();

    const [trendsResult, summaryResult] = await Promise.all([
      supabase
        .from('market_trends')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(50),
      supabase
        .from('executive_summaries')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(1),
    ]);

    if (trendsResult.error) {
      throw new Error(
        `Gagal membaca tabel market_trends: ${trendsResult.error.message}`,
      );
    }

    if (summaryResult.error) {
      throw new Error(
        `Gagal membaca tabel executive_summaries: ${summaryResult.error.message}`,
      );
    }

    const trendRows = ((trendsResult.data as DbRow[] | null) ?? []).sort(
      (a, b) => getRowTimestamp(b).localeCompare(getRowTimestamp(a)),
    );

    const commodities: CommodityPrice[] = [];
    const foodTrends: FoodTrend[] = [];

    for (const row of trendRows) {
      const rawType = (
        toStringValue(row.type) ||
        toStringValue(row.trend_type) ||
        toStringValue(row.category)
      ).toLowerCase();

      const date = getRowTimestamp(row).slice(0, 10) || new Date().toISOString().slice(0, 10);
      const name =
        toStringValue(row.name) ||
        toStringValue(row.commodity_name) ||
        toStringValue(row.title) ||
        'Tren Pasar';

      const payloadObj =
        row.payload && typeof row.payload === 'object'
          ? (row.payload as Record<string, unknown>)
          : {};

      if (rawType === 'commodity' || row.price !== undefined || row.harga_per_kg !== undefined) {
        commodities.push({
          name:
            toStringValue(row.nama_komoditas) ||
            name,
          type: 'commodity',
          date,
          region:
            toStringValue(row.region) ||
            toStringValue(row.wilayah) ||
            toStringValue(payloadObj.region) ||
            'Indonesia',
          price: toNullableNumber(row.price ?? row.harga_per_kg ?? payloadObj.price),
          changePercentage: toNullableNumber(
            row.change_percentage ??
              row.changePercentage ??
              row.persentase_perubahan ??
              payloadObj.change_percentage ??
              payloadObj.changePercentage,
          ),
          source:
            toStringValue(row.source) ||
            toStringValue(payloadObj.source) ||
            'AI Market Radar',
        });
      } else {
        foodTrends.push({
          name:
            toStringValue(row.nama_tren) ||
            name,
          type: 'food_trend',
          date,
          payload: {
            ...payloadObj,
            description:
              toStringValue(payloadObj.description) ||
              toStringValue(row.description) ||
              toStringValue(row.deskripsi) ||
              toStringValue(row.summary) ||
              'Tren kuliner terbaru.',
            recommendation:
              toStringValue(payloadObj.recommendation) ||
              toStringValue(row.recommendation) ||
              toStringValue(row.saran_aksi) ||
              '',
          },
        });
      }
    }

    const latestSummary = (summaryResult.data?.[0] as DbRow | undefined) ?? null;

    const rawActionItems =
      latestSummary?.action_items ??
      latestSummary?.actionItems ??
      latestSummary?.rekomendasi;

    const parsedActionItems = Array.isArray(rawActionItems)
      ? rawActionItems
          .map((item) => {
            if (typeof item === 'string') return item.trim();
            if (item && typeof item === 'object') {
              const obj = item as Record<string, unknown>;
              const judul = toStringValue(obj.judul);
              const aksi = toStringValue(obj.aksi);
              if (judul && aksi) return `${judul}: ${aksi}`;
              return aksi || judul;
            }
            return '';
          })
          .filter(Boolean)
      : parseActionItems(rawActionItems);

    const executiveSummary: ExecutiveSummary | null = latestSummary
      ? {
          headline:
            toStringValue(latestSummary.headline) ||
            toStringValue(latestSummary.title) ||
            toStringValue(latestSummary.judul) ||
            'Ringkasan Eksekutif AI',
          content:
            toStringValue(latestSummary.content) ||
            toStringValue(latestSummary.summary) ||
            toStringValue(latestSummary.ringkasan_eksekutif) ||
            toStringValue(latestSummary.body) ||
            '',
          actionItems: parsedActionItems,
          generatedAt:
            toStringValue(latestSummary.generated_at) ||
            toStringValue(latestSummary.summary_date) ||
            toStringValue(latestSummary.created_at) ||
            undefined,
        }
      : null;

    const data: MarketTrendsData = {
      commodities,
      foodTrends,
      executiveSummary,
    };

    return NextResponse.json({
      success: true,
      message: 'Data tren pasar berhasil diambil.',
      data,
      meta: {
        timestamp: executiveSummary?.generatedAt ?? new Date().toISOString(),
        isFallback: Boolean(latestSummary?.is_fallback),
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        message:
          error instanceof Error
            ? error.message
            : 'Gagal mengambil data tren pasar dari Supabase.',
      },
      { status: 500 },
    );
  }
}
