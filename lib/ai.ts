import { z } from 'zod';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database, Json } from '@/lib/supabase/database.types';
import type {
  CommodityPrice,
  CommodityPriceHistoryPoint,
  ExecutiveSummary,
  FoodTrend,
  MarketTrendsData,
} from '@/lib/types';

const GEMINI_MODEL = 'gemini-3.5-flash';
const GEMINI_TIMEOUT_MS = 15_000;
const AI_SERVICE_TIMEOUT_MS = 120_000;

type AnySupabaseClient = SupabaseClient<Database>;
type JsonObject = Record<string, unknown>;

export type AIJob =
  | 'run-nightly'
  | 'predict-sales'
  | 'calculate-bom'
  | 'commodity-prices'
  | 'culinary-trends'
  | 'executive-summary';

function getAIServiceConfig(): { baseUrl?: string; apiKey?: string } {
  const rawBaseUrl =
    process.env.AI_BASE_URL ?? process.env.NEXT_PUBLIC_AI_API_URL;
  const baseUrl = rawBaseUrl?.trim().replace(/\/+$/, '') || undefined;
  const apiKey = process.env.AI_API_KEY?.trim() || undefined;
  return { baseUrl, apiKey };
}

function asObject(value: unknown): JsonObject {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as JsonObject)
    : {};
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function asNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function asStringList(value: unknown): string[] {
  return asArray(value).filter(
    (item): item is string => typeof item === 'string',
  );
}

/**
 * Memanggil endpoint job pada Python FastAPI AI Service eksternal.
 */
export async function callAI(job: AIJob) {
  const { baseUrl, apiKey } = getAIServiceConfig();
  if (!baseUrl) {
    throw new Error('AI_BASE_URL / NEXT_PUBLIC_AI_API_URL belum diisi');
  }

  const res = await fetch(`${baseUrl}/api/v1/ai/${job}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(apiKey ? { 'X-API-Key': apiKey } : {}),
    },
    body: '{}',
    signal: AbortSignal.timeout(120_000),
  });

  if (!res.ok) throw new Error(`Service AI gagal: ${res.status}`);

  return res.json();
}

export type ExternalAIServiceTrendsResult =
  | {
    ok: true;
    data: MarketTrendsData;
    isFallback: boolean;
    fallbackReason?: string;
  }
  | {
    ok: false;
    configured: boolean;
    reason: string;
  };

/**
 * Mengambil cache market trends dari Python FastAPI AI Service jika URL dikonfigurasi.
 */

export async function fetchMarketTrendsFromAIService(): Promise<
  | {
      ok: true;
      data: MarketTrendsData;
      isFallback: boolean;
      fallbackReason?: string;
    }
  | {
      ok: false;
      configured: boolean;
      reason: string;
    }
> {
  const { baseUrl, apiKey } = getAIServiceConfig();

  if (!baseUrl) {
    return {
      ok: false,
      configured: false,
      reason: 'AI_BASE_URL / NEXT_PUBLIC_AI_API_URL belum tersedia.',
    };
  }

  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    ...(apiKey ? { 'X-API-Key': apiKey } : {}),
  };

  try {
    const wilayah = 'Jawa Timur';
    const query = `?wilayah=${encodeURIComponent(wilayah)}`;

    const [priceResult, trendResult] = await Promise.allSettled([
      fetch(`${baseUrl}/api/v1/ai/commodity-prices${query}`, {
        method: 'POST',
        headers,
        body: '{}',
        cache: 'no-store',
        signal: AbortSignal.timeout(AI_SERVICE_TIMEOUT_MS),
      }),
      fetch(`${baseUrl}/api/v1/ai/culinary-trends${query}`, {
        method: 'POST',
        headers,
        body: '{}',
        cache: 'no-store',
        signal: AbortSignal.timeout(AI_SERVICE_TIMEOUT_MS),
      }),
    ]);

    let priceReport: JsonObject = {};
    let trendReport: JsonObject = {};
    const errors: string[] = [];

    if (priceResult.status === 'fulfilled') {
      const response = priceResult.value;
      const body = asObject(
        await response.json().catch(() => null),
      );

      if (response.ok) {
        priceReport = body;
      } else {
        errors.push(`Harga komoditas HTTP ${response.status}`);
      }
    } else {
      errors.push('Gagal mengambil harga komoditas');
    }

    if (trendResult.status === 'fulfilled') {
      const response = trendResult.value;
      const body = asObject(
        await response.json().catch(() => null),
      );

      if (response.ok) {
        trendReport = body;
      } else {
        errors.push(`Tren kuliner HTTP ${response.status}`);
      }
    } else {
      errors.push('Gagal mengambil tren kuliner');
    }

    const commodities: CommodityPrice[] = asArray(
      priceReport.komoditas,
    ).map((item) => {
      const commodity = asObject(item);

      const sources = asStringList(commodity.sumber_berita);

      const reportSources = asArray(priceReport.sumber).map(
        (source) => {
          const citation = asObject(source);
          const title = asString(citation.judul);
          const url = asString(citation.url);

          return title && url ? `${title} (${url})` : title || url;
        },
      ).filter(Boolean);

      return {
        name: asString(commodity.nama_komoditas, 'Komoditas'),
        type: 'commodity',
        date: asString(
          priceReport.tanggal,
          asString(priceReport.generated_at),
        ),
        region: asString(priceReport.wilayah, wilayah),
        price: asNumber(commodity.harga_per_kg),
        changePercentage: asNumber(
          commodity.persentase_perubahan,
        ),
        source: sources.length
          ? sources.join(', ')
          : reportSources.join(', ') || 'Sumber tidak dicantumkan',
      };
    });

    const foodTrends: FoodTrend[] = asArray(
      trendReport.tren,
    ).map((item) => {
      const trend = asObject(item);

      return {
        name: asString(trend.nama_tren, 'Tren kuliner'),
        type: 'food_trend',
        date: asString(
          trendReport.tanggal,
          asString(trendReport.generated_at),
        ),
        payload: {
          description: asString(trend.deskripsi),
          recommendation: asString(trend.saran_aksi),
          category: asString(trend.kategori, 'lainnya'),
          popularity: asString(trend.tingkat_popularitas),
          relevance: asString(trend.relevansi_bakso_lintang),
          keywords: asStringList(trend.kata_kunci),
          sources: asStringList(trend.sumber_berita),
        },
      };
    });

    if (commodities.length === 0 && foodTrends.length === 0) {
      return {
        ok: false,
        configured: true,
        reason: errors.length
          ? errors.join('. ')
          : 'AI Service belum mengembalikan data harga komoditas atau tren kuliner.',
      };
    }

    const isFallback =
      priceReport.is_offline_cache === true ||
      trendReport.is_offline_cache === true ||
      priceReport.status_data === 'Offline Data' ||
      trendReport.status_data === 'Offline Data';

    const executiveSummary: ExecutiveSummary = {
      headline: '',
      content: '',
      actionItems: [],
      generatedAt: asString(
        trendReport.generated_at,
        asString(priceReport.generated_at),
      ),
    };

    return {
      ok: true,
      data: {
        commodities,
        foodTrends,
        executiveSummary,
      },
      isFallback,
      ...(isFallback || errors.length > 0
        ? {
            fallbackReason: [
              isFallback ? 'AI Service menggunakan data offline/cache.' : '',
              ...errors,
            ].filter(Boolean).join(' '),
          }
        : {}),
    };
  } catch (error) {
    const isTimeout =
      error instanceof Error &&
      (error.name === 'TimeoutError' || error.name === 'AbortError');

    return {
      ok: false,
      configured: true,
      reason: isTimeout
        ? 'AI Service membutuhkan waktu terlalu lama.'
        : error instanceof Error
          ? `Tidak dapat terhubung ke AI Service: ${error.message}`
          : 'Tidak dapat terhubung ke AI Service.',
    };
  }
}



type MarketTrendDbRow = {
  id: number;
  kind?: string | null;
  type?: string | null;
  item?: string | null;
  name: string | null;
  trend_date: string;
  region: string;
  price?: number | null;
  change_pct?: number | null;
  source?: string | null;
  payload: Json;
  created_at: string;
};

type ExecutiveSummaryDbRow = {
  id: number;
  run_id?: string | null;
  summary_date: string;
  headline: string | null;
  content: string | null;
  summary_text?: string | null;
  action_items: Json;
  payload: Json;
  created_at: string;
};

const geminiTrendsResponseSchema = z.object({
  commodities: z
    .array(
      z.object({
        name: z.string().min(1),
        region: z.string().default('Surabaya'),
        price: z.number().nullable().default(null),
        changePercentage: z.number().nullable().default(null),
        source: z.string().default('Google Search / PIHPS'),
      }),
    )
    .min(1),
  foodTrends: z
    .array(
      z.object({
        name: z.string().min(1),
        description: z.string().min(1),
        recommendation: z.string().min(1),
        demandFactor: z.number().optional(),
      }),
    )
    .min(1),
  executiveSummary: z.object({
    headline: z.string().min(1),
    content: z.string().min(1),
    actionItems: z.array(z.string().min(1)).min(1),
  }),
});

const geminiSummaryOnlySchema = z.object({
  headline: z.string().min(1),
  content: z.string().min(1),
  actionItems: z.array(z.string().min(1)).min(1),
});

export function getJakartaDateString(offsetDays = 0): string {
  const now = new Date();
  const target = new Date(now.getTime() + offsetDays * 24 * 60 * 60 * 1000);

  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(target);

  const year = parts.find((p) => p.type === 'year')?.value;
  const month = parts.find((p) => p.type === 'month')?.value;
  const day = parts.find((p) => p.type === 'day')?.value;

  return `${year}-${month}-${day}`;
}

export function addDaysToIsoDate(isoDate: string, days: number): string {
  const [year, month, day] = isoDate.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return date.toISOString().slice(0, 10);
}

function stripJsonCodeFences(rawText: string): string {
  const trimmed = rawText.trim();
  const fenceMatch = /```(?:json)?\s*([\s\S]*?)```/i.exec(trimmed);
  if (fenceMatch) {
    return fenceMatch[1].trim();
  }
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}

async function callGeminiApi(
  prompt: string,
  options: { useSearchGrounding?: boolean; jsonMimeType?: boolean } = {},
): Promise<{ ok: true; text: string } | { ok: false; reason: string }> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();

  if (!apiKey) {
    return {
      ok: false,
      reason: 'GEMINI_API_KEY belum dikonfigurasi di environment.',
    };
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const payload: Record<string, unknown> = {
    contents: [
      {
        role: 'user',
        parts: [{ text: prompt }],
      },
    ],
    generationConfig: {
      temperature: 0.3,
      ...(options.jsonMimeType
        ? { responseMimeType: 'application/json' }
        : {}),
    },
  };

  if (options.useSearchGrounding) {
    payload.tools = [{ google_search: {} }];
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS);

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    if (!response.ok) {
      const errorBody = await response.text().catch(() => '');
      return {
        ok: false,
        reason: `Gemini API mengembalikan status ${response.status}${errorBody ? `: ${errorBody.slice(0, 180)}` : ''}`,
      };
    }

    const json = (await response.json().catch(() => null)) as {
      candidates?: Array<{
        content?: {
          parts?: Array<{ text?: string }>;
        };
      }>;
    } | null;

    const text =
      json?.candidates?.[0]?.content?.parts
        ?.map((part) => part.text ?? '')
        .join('')
        .trim() ?? '';

    if (!text) {
      return {
        ok: false,
        reason: 'Respons Gemini API tidak mengandung teks output.',
      };
    }

    return { ok: true, text };
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      return {
        ok: false,
        reason: 'Permintaan ke Gemini API melebihi batas waktu (timeout).',
      };
    }

    return {
      ok: false,
      reason:
        error instanceof Error
          ? `Gagal menghubungi Gemini API: ${error.message}`
          : 'Gagal menghubungi Gemini API.',
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

export type GeminiTrendsGenerationResult =
  | {
    ok: true;
    commodities: CommodityPrice[];
    foodTrends: FoodTrend[];
    executiveSummary: ExecutiveSummary;
  }
  | {
    ok: false;
    reason: string;
  };

export async function generateMarketTrendsWithGemini(
  targetDate: string,
): Promise<GeminiTrendsGenerationResult> {
  const prompt = `Kamu adalah analis pasar kuliner & komoditas bahan baku UMKM bakso di Indonesia (fokus wilayah Surabaya/Jawa Timur) untuk tanggal ${targetDate}.
Kembalikan HANYA JSON valid (tanpa teks tambahan di luar JSON) dengan struktur persis berikut:
{
  "commodities": [
    {
      "name": "Daging Sapi",
      "region": "Surabaya",
      "price": 135000,
      "changePercentage": 1.5,
      "source": "PIHPS / Pasar Tradisional"
    }
  ],
  "foodTrends": [
    {
      "name": "Nama tren kuliner bakso terkini",
      "description": "Ringkasan tren kuliner 1-2 kalimat.",
      "recommendation": "Saran praktis untuk bisnis Bakso Lintang.",
      "demandFactor": 1.05
    }
  ],
  "executiveSummary": {
    "headline": "Ringkasan utama kondisi pasar hari ini",
    "content": "Analisis ringkas 2-3 kalimat mengenai tren harga bahan pokok dan peluang menu bakso.",
    "actionItems": [
      "Tindakan konkret 1",
      "Tindakan konkret 2",
      "Tindakan konkret 3"
    ]
  }
}
Sertakan minimal 5 komoditas utama bakso (Daging Sapi, Bawang Putih, Cabai Rawit, Tepung Tapioka, Mie Kuning) dan 3 tren kuliner bakso Indonesia.`;

  // Coba dengan Google Search grounding terlebih dahulu; jika ditolak, ulangi dengan JSON mode standar.
  let apiResult = await callGeminiApi(prompt, { useSearchGrounding: true });

  if (!apiResult.ok && apiResult.reason.includes('400')) {
    apiResult = await callGeminiApi(prompt, { jsonMimeType: true });
  }

  if (!apiResult.ok) {
    return apiResult;
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(stripJsonCodeFences(apiResult.text));
  } catch {
    return {
      ok: false,
      reason: 'Output Gemini API tidak berbentuk JSON yang valid.',
    };
  }

  const validated = geminiTrendsResponseSchema.safeParse(parsedJson);
  if (!validated.success) {
    return {
      ok: false,
      reason: 'Struktur JSON dari Gemini API tidak sesuai kontrak market trends.',
    };
  }

  const nowIso = new Date().toISOString();

  const commodities: CommodityPrice[] = validated.data.commodities.map(
    (item) => ({
      name: item.name,
      type: 'commodity',
      date: targetDate,
      region: item.region,
      price: item.price,
      changePercentage: item.changePercentage,
      source: item.source,
    }),
  );

  const foodTrends: FoodTrend[] = validated.data.foodTrends.map((item) => ({
    name: item.name,
    type: 'food_trend',
    date: targetDate,
    payload: {
      description: item.description,
      recommendation: item.recommendation,
      ...(item.demandFactor !== undefined
        ? { demandFactor: item.demandFactor }
        : {}),
    },
  }));

  const executiveSummary: ExecutiveSummary = {
    headline: validated.data.executiveSummary.headline,
    content: validated.data.executiveSummary.content,
    actionItems: validated.data.executiveSummary.actionItems,
    generatedAt: nowIso,
  };

  return {
    ok: true,
    commodities,
    foodTrends,
    executiveSummary,
  };
}

export interface ExecutiveSummaryContext {
  targetDate: string;
  totalPredictedPortions: number;
  totalEstimatedRevenue: number;
  topPredictedMenu: string;
  peakDemandDay: string;
  commodities: CommodityPrice[];
  foodTrends: FoodTrend[];
}

export function buildDeterministicExecutiveSummary(
  context: ExecutiveSummaryContext,
): ExecutiveSummary {
  const risingCommodities = context.commodities
    .filter((c) => typeof c.changePercentage === 'number' && c.changePercentage > 0)
    .map((c) => `${c.name} (+${c.changePercentage}%)`);

  const topTrend = context.foodTrends[0]?.name;

  const headline = context.topPredictedMenu
    ? `Proyeksi permintaan dipimpin oleh ${context.topPredictedMenu}`
    : `Ringkasan operasional Bakso Lintang untuk ${context.targetDate}`;

  const revenueText = new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(context.totalEstimatedRevenue);

  const parts: string[] = [
    `Total proyeksi permintaan 7 hari ke depan diperkirakan mencapai ${context.totalPredictedPortions.toLocaleString('id-ID')} porsi dengan estimasi omzet ${revenueText}.`,
  ];

  if (context.peakDemandDay) {
    parts.push(`Puncak permintaan diproyeksikan terjadi pada ${context.peakDemandDay}.`);
  }

  if (risingCommodities.length > 0) {
    parts.push(
      `Perlu pemantauan biaya pembelian karena kenaikan harga pada ${risingCommodities.slice(0, 3).join(', ')}.`,
    );
  }

  const actionItems: string[] = [
    context.topPredictedMenu
      ? `Pastikan kesiapan bahan baku utama untuk menu ${context.topPredictedMenu}.`
      : 'Periksa ketersediaan stok bahan baku inti sebelum jam operasional.',
    risingCommodities.length > 0
      ? `Evaluasi pembelian bertahap atau cari pemasok alternatif untuk ${risingCommodities[0]}.`
      : 'Lakukan pembelian sesuai rekomendasi Smart Purchasing untuk menjaga efisiensi modal.',
    topTrend
      ? `Pertimbangkan promosi atau variasi menu terkait tren "${topTrend}".`
      : 'Lakukan pencatatan stok fisik harian secara rutin agar kalkulasi kebutuhan bersih akurat.',
  ];

  return {
    headline,
    content: parts.join(' '),
    actionItems,
    generatedAt: new Date().toISOString(),
  };
}

export async function generateExecutiveSummaryWithGemini(
  context: ExecutiveSummaryContext,
): Promise<
  | { ok: true; summary: ExecutiveSummary }
  | { ok: false; reason: string }
> {
  const prompt = `Kamu adalah Business Intelligence advisor untuk UMKM "Bakso Lintang".
Berdasarkan data berikut untuk target tanggal ${context.targetDate}:
- Total proyeksi 7 hari: ${context.totalPredictedPortions} porsi
- Estimasi omzet 7 hari: Rp ${context.totalEstimatedRevenue}
- Menu terlaris diproyeksikan: ${context.topPredictedMenu || 'Belum tersedia'}
- Hari permintaan tertinggi: ${context.peakDemandDay || 'Belum tersedia'}
- Harga komoditas terkini: ${JSON.stringify(context.commodities.slice(0, 6))}
- Tren kuliner: ${JSON.stringify(context.foodTrends.slice(0, 3))}

Buat ringkasan eksekutif bisnis dalam Bahasa Indonesia. Kembalikan JSON valid:
{
  "headline": "string singkat max 12 kata",
  "content": "analisis 2-3 kalimat padat dan relevan",
  "actionItems": ["saran 1", "saran 2", "saran 3"]
}`;

  const apiResult = await callGeminiApi(prompt, { jsonMimeType: true });
  if (!apiResult.ok) {
    return apiResult;
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(stripJsonCodeFences(apiResult.text));
  } catch {
    return {
      ok: false,
      reason: 'Output ringkasan AI Gemini tidak berbentuk JSON valid.',
    };
  }

  const validated = geminiSummaryOnlySchema.safeParse(parsedJson);
  if (!validated.success) {
    return {
      ok: false,
      reason: 'Struktur JSON ringkasan eksekutif Gemini tidak sesuai kontrak.',
    };
  }

  return {
    ok: true,
    summary: {
      headline: validated.data.headline,
      content: validated.data.content,
      actionItems: validated.data.actionItems,
      generatedAt: new Date().toISOString(),
    },
  };
}

export async function persistMarketTrends(
  supabase: AnySupabaseClient,
  commodities: CommodityPrice[],
  foodTrends: FoodTrend[],
  trendDate: string,
): Promise<{ error: string | null }> {
  const rows: Database['public']['Tables']['market_trends']['Insert'][] = [
    ...commodities.map((item) => ({
      kind: 'price',
      type: 'commodity',
      item: item.name,
      name: item.name,
      trend_date: item.date || trendDate,
      region: item.region?.trim() || 'Surabaya',
      price: item.price,
      change_pct: item.changePercentage,
      source: item.source ?? null,
      payload: {},
    })),
    ...foodTrends.map((item) => ({
      kind: 'trend',
      type: 'food_trend',
      item: item.name,
      name: item.name,
      trend_date: item.date || trendDate,
      region: 'Indonesia',
      price: null,
      change_pct: null,
      source: 'Gemini AI',
      payload: item.payload as Json,
    })),
  ];

  if (rows.length === 0) {
    return { error: null };
  }

  const { error } = await supabase.from('market_trends').insert(rows);
  if (error) {
    return { error: error.message };
  }

  return { error: null };
}

export interface CachedTrendsResult {
  data: MarketTrendsData;
  hasAnyData: boolean;
  isStale: boolean;
  latestCreatedAt: string | null;
}

function buildCommodityHistoryMap(
  trendRows: MarketTrendDbRow[],
): Map<string, CommodityPriceHistoryPoint[]> {
  const byCommodityAndDate = new Map<string, Map<string, number>>();

  for (const row of trendRows) {
    const isCommodity = row.type === 'commodity' || row.kind === 'price';
    if (!isCommodity) continue;

    const rawName = (row.name || row.item || '').trim();
    if (!rawName) continue;
    if (row.price === null || row.price === undefined) continue;

    const numericPrice = Number(row.price);
    if (!Number.isFinite(numericPrice)) continue;

    const key = rawName.toLowerCase();
    const dateKey = row.trend_date.slice(0, 10);

    let dateMap = byCommodityAndDate.get(key);
    if (!dateMap) {
      dateMap = new Map<string, number>();
      byCommodityAndDate.set(key, dateMap);
    }

    // trendRows terurut terbaru lebih dulu, sehingga nilai pertama untuk tanggal tsb dipertahankan.
    if (!dateMap.has(dateKey)) {
      dateMap.set(dateKey, numericPrice);
    }
  }

  const historyMap = new Map<string, CommodityPriceHistoryPoint[]>();

  for (const [key, dateMap] of byCommodityAndDate.entries()) {
    const points = Array.from(dateMap.entries())
      .map(([date, price]) => ({ date, price }))
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-7);

    historyMap.set(key, points);
  }

  return historyMap;
}

export async function attachCommodityPriceHistory(
  supabase: AnySupabaseClient,
  commodities: CommodityPrice[],
): Promise<CommodityPrice[]> {
  if (commodities.length === 0) return commodities;

  const { data, error } = await supabase
    .from('market_trends')
    .select('*')
    .order('trend_date', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(200);

  if (error || !data) {
    return commodities;
  }

  const historyMap = buildCommodityHistoryMap(
    data as unknown as MarketTrendDbRow[],
  );

  return commodities.map((item) => {
    const points = historyMap.get(item.name.trim().toLowerCase());
    if (!points || points.length === 0) return item;
    return {
      ...item,
      priceHistory: points,
    };
  });
}

function extractSummaryFromRow(summaryRow: ExecutiveSummaryDbRow): ExecutiveSummary {
  const payloadObj =
    summaryRow.payload &&
    typeof summaryRow.payload === 'object' &&
    !Array.isArray(summaryRow.payload)
      ? (summaryRow.payload as Record<string, unknown>)
      : {};

  const rawActionItems = Array.isArray(summaryRow.action_items)
    ? summaryRow.action_items
    : Array.isArray(payloadObj.actionItems)
      ? payloadObj.actionItems
      : Array.isArray(payloadObj.rekomendasi)
        ? payloadObj.rekomendasi.map((rec) =>
            rec && typeof rec === 'object' && !Array.isArray(rec)
              ? (rec as Record<string, unknown>).aksi
              : rec,
          )
        : [];

  const actionItems = rawActionItems.filter(
    (item): item is string => typeof item === 'string' && item.trim().length > 0,
  );

  const headline =
    (typeof summaryRow.headline === 'string' && summaryRow.headline.trim()) ||
    (typeof payloadObj.headline === 'string' && payloadObj.headline.trim()) ||
    'Ringkasan Eksekutif AI';

  const content =
    (typeof summaryRow.content === 'string' && summaryRow.content.trim()) ||
    (typeof summaryRow.summary_text === 'string' &&
      summaryRow.summary_text.trim()) ||
    (typeof payloadObj.content === 'string' && payloadObj.content.trim()) ||
    (typeof payloadObj.ringkasan_eksekutif === 'string' &&
      payloadObj.ringkasan_eksekutif.trim()) ||
    '';

  return {
    headline,
    content,
    actionItems,
    generatedAt: summaryRow.created_at,
  };
}

export async function readCachedTrendsAndSummary(
  supabase: AnySupabaseClient,
): Promise<{ ok: true; result: CachedTrendsResult } | { ok: false; error: string }> {
  const [trendsResponse, summaryResponse] = await Promise.all([
    supabase
      .from('market_trends')
      .select('*')
      .order('trend_date', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(200),
    supabase
      .from('executive_summaries')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  if (trendsResponse.error) {
    return { ok: false, error: trendsResponse.error.message };
  }

  if (summaryResponse.error) {
    return { ok: false, error: summaryResponse.error.message };
  }

  const trendRows = (trendsResponse.data ?? []) as unknown as MarketTrendDbRow[];
  const summaryRow = summaryResponse.data as unknown as ExecutiveSummaryDbRow | null;
  const historyMap = buildCommodityHistoryMap(trendRows);

  const commodities: CommodityPrice[] = [];
  const seenCommodities = new Set<string>();
  const foodTrends: FoodTrend[] = [];
  const seenFoodTrends = new Set<string>();

  for (const row of trendRows) {
    const isCommodity = row.type === 'commodity' || row.kind === 'price';
    const isFoodTrend = row.type === 'food_trend' || row.kind === 'trend';
    const rowName = (row.name || row.item || '').trim();
    if (!rowName) {
      console.warn(
        '[readCachedTrendsAndSummary] Mengabaikan baris market_trends tanpa nama:',
        row.id,
      );
      continue;
    }

    if (isCommodity) {
      const key = rowName.toLowerCase();
      if (seenCommodities.has(key)) continue;
      seenCommodities.add(key);

      const priceHistory = historyMap.get(key);

      commodities.push({
        name: rowName,
        type: 'commodity',
        date: row.trend_date,
        region: row.region ?? 'Surabaya',
        price: row.price !== null && row.price !== undefined ? Number(row.price) : null,
        changePercentage:
          row.change_pct !== null && row.change_pct !== undefined
            ? Number(row.change_pct)
            : null,
        source: row.source ?? 'Cache Database',
        ...(priceHistory && priceHistory.length > 0 ? { priceHistory } : {}),
      });
    } else if (isFoodTrend) {
      const key = rowName.toLowerCase();
      if (seenFoodTrends.has(key)) continue;
      seenFoodTrends.add(key);

      const rawPayload =
        row.payload && typeof row.payload === 'object' && !Array.isArray(row.payload)
          ? (row.payload as Record<string, unknown>)
          : {};

      foodTrends.push({
        name: rowName,
        type: 'food_trend',
        date: row.trend_date,
        payload: {
          ...rawPayload,
          description:
            typeof rawPayload.description === 'string'
              ? rawPayload.description
              : 'Informasi tren kuliner terkini.',
          recommendation:
            typeof rawPayload.recommendation === 'string'
              ? rawPayload.recommendation
              : 'Pantau minat pelanggan terhadap variasi menu terkait.',
        },
      });
    }
  }
  const executiveSummary: ExecutiveSummary = summaryRow
    ? extractSummaryFromRow(summaryRow)
    : {
        headline: 'Ringkasan AI belum tersedia',
        content:
          'Belum ada ringkasan eksekutif yang tersimpan. Jalankan pembaruan tren atau proses harian terlebih dahulu.',
        actionItems: [],
      };

  const timestamps = [
    trendRows[0]?.created_at,
    summaryRow?.created_at,
  ].filter((ts): ts is string => Boolean(ts));

  const latestCreatedAt =
    timestamps.length > 0
      ? timestamps.sort((a, b) => b.localeCompare(a))[0]
      : null;

  const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;
  const isStale =
    !latestCreatedAt ||
    Date.now() - new Date(latestCreatedAt).getTime() > TWENTY_FOUR_HOURS_MS;

  const hasAnyData =
    commodities.length > 0 || foodTrends.length > 0 || Boolean(summaryRow);

  return {
    ok: true,
    result: {
      data: {
        commodities,
        foodTrends,
        executiveSummary,
      },
      hasAnyData,
      isStale,
      latestCreatedAt,
    },
  };
}

export function buildEmptyTrendsFallback(): MarketTrendsData {
  return {
    commodities: [],
    foodTrends: [],
    executiveSummary: {
      headline: 'Data tren pasar belum tersedia',
      content:
        'Belum ada data tren pasar maupun ringkasan AI yang tersimpan di database.',
      actionItems: [],
      generatedAt: new Date().toISOString(),
    },
  };
}
