import type {
  CommodityPrice,
  DailyForecast,
  ExecutiveSummary,
  FoodTrend,
  ForecastingData,
  MarketTrendsData,
  MenuForecast,
  PurchaseUnit,
  ShoppingItem,
  ShoppingListData,
} from '@/lib/types';

const AI_TIMEOUT_MS = 180_000;
const DEFAULT_AI_API_URL = 'http://localhost:8000';

export class AiServiceError extends Error {
  status: number;
  details?: unknown;

  constructor(message: string, status: number, details?: unknown) {
    super(message);
    this.name = 'AiServiceError';
    this.status = status;
    this.details = details;
  }
}

export interface AiRunNightlyPayload {
  target_date?: string;
  force_rerun?: boolean;
  wilayah?: string;
  [key: string]: unknown;
}

export interface AiPredictSalesPayload {
  target_date?: string;
  days?: number;
  horizon_days?: number;
  [key: string]: unknown;
}

export interface AiCalculateBomPayload {
  target_date?: string;
  forecast_run_id?: string;
  [key: string]: unknown;
}

export interface AiMarketPricesPayload {
  target_date?: string;
  wilayah?: string;
  region?: string;
  commodities?: string[];
  [key: string]: unknown;
}

export interface AiCulinaryTrendsPayload {
  target_date?: string;
  wilayah?: string;
  keywords?: string[];
  [key: string]: unknown;
}

export interface AiExecutiveSummaryPayload {
  target_date?: string;
  forecast_run_id?: string;
  [key: string]: unknown;
}

export interface NightlyMenuForecastItem {
  forecast_date: string;
  menu_id: string;
  menu_code?: string;
  item_name: string;
  model_used?: string;
  forecast?: number;
  forecast_rounded?: number;
  forecast_safe_stock?: number;
  ci_lower?: number;
  ci_upper?: number;
  estimated_sales_rp?: number;
}

export interface NightlyBomItem {
  ingredient_code?: string;
  ingredient_id: string;
  name: string;
  base_unit?: string;
  kebutuhan_kotor?: number;
  sisa_stok?: number;
  kebutuhan_netto?: number;
  jumlah_pembelian?: number;
  purchase_unit?: string;
  estimasi_biaya?: number;
}

export interface NightlyCommodityItem {
  nama_komoditas: string;
  harga_per_kg?: number | null;
  persentase_perubahan?: number | null;
  sumber_berita?: string[];
}

export interface NightlyFoodTrendItem {
  nama_tren: string;
  deskripsi?: string;
  saran_aksi?: string;
  [key: string]: unknown;
}

export interface NightlyRecommendationItem {
  judul?: string;
  aksi?: string;
  alasan?: string;
  prioritas?: string;
}

export interface NightlyPipelineResponse {
  status_data?: string;
  generated_at?: string;
  errors?: string[];
  forecast?: {
    run_date?: string;
    horizon?: number;
    model_version?: string;
    generated_at?: string;
    menu_forecasts?: NightlyMenuForecastItem[];
  };
  bom?: {
    target_date?: string;
    parameters?: {
      stock_mode?: string;
    };
    summary?: {
      total_estimasi_biaya?: number;
    };
    items?: NightlyBomItem[];
  };
  harga?: {
    wilayah?: string;
    tanggal?: string;
    komoditas?: NightlyCommodityItem[];
  };
  tren?: {
    wilayah?: string;
    tanggal?: string;
    tren?: NightlyFoodTrendItem[];
  };
  ringkasan?: {
    ringkasan_eksekutif?: string;
    rekomendasi?: NightlyRecommendationItem[];
    generated_at?: string;
  };
}

export type AiJsonResponse = Record<string, unknown>;

function getAiBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_AI_API_URL?.trim();
  const baseUrl = configured || DEFAULT_AI_API_URL;
  return baseUrl.replace(/\/+$/, '');
}

function extractErrorMessage(payload: unknown, fallback: string): string {
  if (!payload || typeof payload !== 'object') {
    return fallback;
  }

  const record = payload as Record<string, unknown>;

  if (typeof record.detail === 'string' && record.detail.trim()) {
    return record.detail;
  }

  if (Array.isArray(record.detail) && record.detail.length > 0) {
    const first = record.detail[0] as Record<string, unknown> | undefined;
    if (first && typeof first.msg === 'string') {
      return first.msg;
    }
  }

  if (
    record.error &&
    typeof record.error === 'object' &&
    typeof (record.error as Record<string, unknown>).message === 'string'
  ) {
    return String((record.error as Record<string, unknown>).message);
  }

  if (typeof record.message === 'string' && record.message.trim()) {
    return record.message;
  }

  return fallback;
}

async function postAiEndpoint<TResponse = AiJsonResponse, TPayload = unknown>(
  endpointPath: string,
  payload?: TPayload,
  externalSignal?: AbortSignal,
): Promise<TResponse> {
  const controller = new AbortController();
  let timedOut = false;

  const abortFromCaller = () => {
    controller.abort(externalSignal?.reason);
  };

  if (externalSignal?.aborted) {
    abortFromCaller();
  } else {
    externalSignal?.addEventListener('abort', abortFromCaller, { once: true });
  }

  const timeoutId = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, AI_TIMEOUT_MS);

  const url = `${getAiBaseUrl()}/api/v1/ai${endpointPath}`;

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(payload ?? {}),
      signal: controller.signal,
    });

    const parsed = (await response.json().catch(() => null)) as unknown;

    if (!response.ok) {
      throw new AiServiceError(
        extractErrorMessage(
          parsed,
          `Gagal menghubungi layanan AI (HTTP ${response.status}).`,
        ),
        response.status,
        parsed,
      );
    }

    if (
      parsed &&
      typeof parsed === 'object' &&
      'success' in parsed &&
      (parsed as Record<string, unknown>).success === false
    ) {
      throw new AiServiceError(
        extractErrorMessage(parsed, 'Layanan AI mengembalikan status gagal.'),
        response.status,
        parsed,
      );
    }

    if (
      parsed &&
      typeof parsed === 'object' &&
      'success' in parsed &&
      (parsed as Record<string, unknown>).success === true &&
      'data' in parsed &&
      (parsed as Record<string, unknown>).data !== undefined
    ) {
      return (parsed as { data: TResponse }).data;
    }

    return parsed as TResponse;
  } catch (error) {
    if (timedOut) {
      throw new AiServiceError(
        'Permintaan ke layanan AI melebihi batas waktu 180 detik (3 menit). Silakan coba kembali.',
        408,
      );
    }

    if (error instanceof AiServiceError) {
      throw error;
    }

    throw new AiServiceError(
      error instanceof Error
        ? `Gagal terhubung ke layanan AI: ${error.message}`
        : 'Gagal terhubung ke layanan AI.',
      503,
    );
  } finally {
    clearTimeout(timeoutId);
    externalSignal?.removeEventListener('abort', abortFromCaller);
  }
}

export function runNightly<TResponse = NightlyPipelineResponse>(
  payload?: AiRunNightlyPayload,
  signal?: AbortSignal,
): Promise<TResponse> {
  return postAiEndpoint<TResponse, AiRunNightlyPayload>(
    '/run-nightly',
    payload,
    signal,
  );
}

export function predictSales<TResponse = AiJsonResponse>(
  payload?: AiPredictSalesPayload,
  signal?: AbortSignal,
): Promise<TResponse> {
  return postAiEndpoint<TResponse, AiPredictSalesPayload>(
    '/predict-sales',
    payload,
    signal,
  );
}

export function calculateBom<TResponse = AiJsonResponse>(
  payload?: AiCalculateBomPayload,
  signal?: AbortSignal,
): Promise<TResponse> {
  return postAiEndpoint<TResponse, AiCalculateBomPayload>(
    '/calculate-bom',
    payload,
    signal,
  );
}

export function getCommodityPrices<TResponse = AiJsonResponse>(
  payload?: AiMarketPricesPayload,
  signal?: AbortSignal,
): Promise<TResponse> {
  return postAiEndpoint<TResponse, AiMarketPricesPayload>(
    '/commodity-prices',
    payload,
    signal,
  );
}

export function getMarketPrices<TResponse = AiJsonResponse>(
  payload?: AiMarketPricesPayload,
  signal?: AbortSignal,
): Promise<TResponse> {
  return getCommodityPrices<TResponse>(payload, signal);
}

export function getCulinaryTrends<TResponse = AiJsonResponse>(
  payload?: AiCulinaryTrendsPayload,
  signal?: AbortSignal,
): Promise<TResponse> {
  return postAiEndpoint<TResponse, AiCulinaryTrendsPayload>(
    '/culinary-trends',
    payload,
    signal,
  );
}

export function getExecutiveSummary<TResponse = AiJsonResponse>(
  payload?: AiExecutiveSummaryPayload,
  signal?: AbortSignal,
): Promise<TResponse> {
  return postAiEndpoint<TResponse, AiExecutiveSummaryPayload>(
    '/executive-summary',
    payload,
    signal,
  );
}

export function mapNightlyToDashboardData(nightly: NightlyPipelineResponse): {
  forecastData: ForecastingData | null;
  trendsData: MarketTrendsData | null;
  shoppingData: ShoppingListData | null;
} {
  let forecastData: ForecastingData | null = null;
  if (nightly.forecast?.menu_forecasts?.length) {
    const grouped = new Map<string, MenuForecast[]>();

    for (const row of nightly.forecast.menu_forecasts) {
      const date = row.forecast_date?.slice(0, 10);
      if (!date) continue;

      const list = grouped.get(date) ?? [];
      list.push({
        menuId: row.menu_id,
        menuName: row.item_name,
        predictedQuantity: Math.round(
          row.forecast_rounded ?? row.forecast ?? 0,
        ),
        lowerBound: Math.round(row.ci_lower ?? 0),
        upperBound: Math.round(row.ci_upper ?? 0),
        estimatedRevenue: Number(row.estimated_sales_rp ?? 0),
      });
      grouped.set(date, list);
    }

    const forecasts: DailyForecast[] = Array.from(grouped.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, items]) => ({ date, items }));

    forecastData = {
      generatedAt:
        nightly.forecast.generated_at ??
        nightly.generated_at ??
        new Date().toISOString(),
      modelUsed: nightly.forecast.model_version ?? 'SARIMA',
      periodDays: nightly.forecast.horizon ?? (forecasts.length || 7),
      forecasts,
    };
  }

  const commodities: CommodityPrice[] = (nightly.harga?.komoditas ?? []).map(
    (item) => ({
      name: item.nama_komoditas,
      type: 'commodity',
      date: nightly.harga?.tanggal ?? new Date().toISOString().slice(0, 10),
      region: nightly.harga?.wilayah ?? 'Jawa Timur',
      price: item.harga_per_kg ?? null,
      changePercentage: item.persentase_perubahan ?? null,
      source: item.sumber_berita?.[0] ?? 'Gemini Search Grounding',
    }),
  );

  const foodTrends: FoodTrend[] = (nightly.tren?.tren ?? []).map((item) => ({
    name: item.nama_tren,
    type: 'food_trend',
    date: nightly.tren?.tanggal ?? new Date().toISOString().slice(0, 10),
    payload: {
      description: item.deskripsi ?? '',
      recommendation: item.saran_aksi ?? '',
    },
  }));

  let executiveSummary: ExecutiveSummary | null = null;
  if (nightly.ringkasan?.ringkasan_eksekutif) {
    const actionItems = (nightly.ringkasan.rekomendasi ?? [])
      .map((rec) =>
        rec.judul && rec.aksi
          ? `${rec.judul}: ${rec.aksi}`
          : rec.aksi || rec.judul || '',
      )
      .filter(Boolean);

    executiveSummary = {
      headline:
        nightly.ringkasan.rekomendasi?.[0]?.judul ??
        'Ringkasan Eksekutif AI Bakso Lintang',
      content: nightly.ringkasan.ringkasan_eksekutif,
      actionItems,
      generatedAt:
        nightly.ringkasan.generated_at ??
        nightly.generated_at ??
        new Date().toISOString(),
    };
  }

  const trendsData: MarketTrendsData | null =
    commodities.length > 0 || foodTrends.length > 0 || executiveSummary
      ? {
          commodities,
          foodTrends,
          executiveSummary,
        }
      : null;

  let shoppingData: ShoppingListData | null = null;
  if (nightly.bom?.items?.length) {
    const items: ShoppingItem[] = nightly.bom.items.map((item) => ({
      id: item.ingredient_id,
      ingredientId: item.ingredient_id,
      ingredientName: item.name,
      grossRequirement: Number(item.kebutuhan_kotor ?? 0),
      remainingStock: Number(item.sisa_stok ?? 0),
      netRequirement: Number(item.kebutuhan_netto ?? 0),
      purchaseQuantity: Number(item.jumlah_pembelian ?? 0),
      purchaseUnit: (item.purchase_unit ?? 'kg') as PurchaseUnit,
      estimatedSubtotal: Number(item.estimasi_biaya ?? 0),
      isPurchased: false,
    }));

    shoppingData = {
      date:
        nightly.bom.target_date ?? new Date().toISOString().slice(0, 10),
      totalEstimatedCost: Number(
        nightly.bom.summary?.total_estimasi_biaya ??
          items.reduce((sum, i) => sum + i.estimatedSubtotal, 0),
      ),
      isStockFallbackZero:
        nightly.bom.parameters?.stock_mode === 'opsi_a_fallback',
      items,
    };
  }

  return {
    forecastData,
    trendsData,
    shoppingData,
  };
}

export const aiService = {
  runNightly,
  predictSales,
  calculateBom,
  getCommodityPrices,
  getMarketPrices,
  getCulinaryTrends,
  getExecutiveSummary,
};
