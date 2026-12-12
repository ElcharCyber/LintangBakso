
'use client';

import { useCallback, useEffect, useState } from 'react';

import Sidebar from '@/components/layout/sidebar';
import Header from '@/components/layout/header';
import DemoForecasting from '@/components/forecasting/DemoForecasting';
import { getSales } from '@/lib/services/sales.service';
import type { MenuCategory, SalesData } from '@/lib/types';

interface DemoForecastRow {
  date: string;
  item_name: string;
  model_used: string;
  forecast_mean: number;
  estimated_revenue: number;
  p80_daily_share: number;
  p90_daily_share: number;
  weekly_p80_ceil: number;
  weekly_p90_ceil: number;
  is_inactive: boolean;
  category: MenuCategory;
}

interface MenuCategoryMapping {
  menuName: string;
  category: MenuCategory;
}

interface ForecastingApiResponse {
  success: boolean;
  message: string;
  data?: {
    generatedAt: string | null;
    modelUsed: string;
    periodDays: number;
    forecasts: {
      date: string;
      items: {
        menuName: string;
        predictedQuantity: number;
        estimatedRevenue: number;
        p80DailyShare: number;
        p90DailyShare: number;
        weeklyP80Ceil: number;
        weeklyP90Ceil: number;
        isInactive: boolean;
        modelUsed: string;
      }[];
    }[];
  };
}

async function getDemoForecasting(): Promise<DemoForecastRow[]> {
  const [response, categoryResponse] = await Promise.all([
    fetch('/api/forecasting?days=7', {
      method: 'GET',
      cache: 'no-store',
    }),
    fetch('/demo/menu_categories.json', {
      cache: 'no-store',
    }),
  ]);

  const result = (await response.json()) as ForecastingApiResponse;

  if (!response.ok || !result.success || !result.data) {
    throw new Error(
      result.message || 'Gagal mengambil data demo forecasting.',
    );
  }

  const responseData = result.data;
  const categoryMappings = categoryResponse.ok
    ? ((await categoryResponse.json()) as MenuCategoryMapping[])
    : [];
  const categoryByMenu = new Map(
    categoryMappings.map((item) => [
      item.menuName.trim().toLowerCase(),
      item.category,
    ]),
  );

  return responseData.forecasts.flatMap((day) =>
    day.items.map((item) => ({
      date: day.date,
      item_name: item.menuName,
      model_used: item.modelUsed || responseData.modelUsed,
      forecast_mean: item.predictedQuantity,
      estimated_revenue: item.estimatedRevenue,
      p80_daily_share: item.p80DailyShare,
      p90_daily_share: item.p90DailyShare,
      weekly_p80_ceil: item.weeklyP80Ceil,
      weekly_p90_ceil: item.weeklyP90Ceil,
      is_inactive: item.isInactive,
      category:
        categoryByMenu.get(item.menuName.trim().toLowerCase()) ??
        'uncategorized',
    })),
  );
}

export default function ForecastingPage() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [demoData, setDemoData] = useState<DemoForecastRow[] | null>(null);
  const [salesData, setSalesData] = useState<SalesData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [salesError, setSalesError] = useState('');

  const fetchForecast = useCallback(async () => {
    setLoading(true);
    setError('');
    setSalesError('');

    try {
      const salesPromise = getSales()
        .then((result) => {
          setSalesData(result);
          return result;
        })
        .catch((salesFetchError: unknown) => {
          setSalesData(null);
          setSalesError(
            salesFetchError instanceof Error
              ? salesFetchError.message
              : 'Gagal mengambil data penjualan aktual.',
          );
          return null;
        });

      const result = await getDemoForecasting();

      if (result.length === 0) {
        throw new Error('Dataset forecasting belum memiliki data.');
      }

      setDemoData(result);
      await salesPromise;
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Terjadi kesalahan saat mengambil data forecasting.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchForecast();
    }, 0);

    return () => clearTimeout(timer);
  }, [fetchForecast]);

  return (
    <div className="owner-dashboard">
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <main className="owner-dashboard-main">
        <Header
          title="Proyeksi Permintaan"
          description="Visualisasi permintaan, omzet, dan estimasi food waste berdasarkan data aktual serta hasil proyeksi."
          onMenuClick={() => setSidebarOpen((previous) => !previous)}
        />

        <div className="owner-dashboard-content forecast-page-content">
          {loading && !demoData ? (
            <section className="forecast-state-card">
              <div className="forecast-loading-spinner" />
              <p>Sedang mengambil data forecasting Data Science...</p>
            </section>
          ) : error && !demoData ? (
            <section className="forecast-state-card forecast-error">
              <h2>Data forecasting belum tersedia</h2>
              <p>{error}</p>
              <button
                type="button"
                onClick={() => void fetchForecast()}
                disabled={loading}
                className="forecast-primary-button"
              >
                {loading ? 'Memuat...' : 'Coba Lagi'}
              </button>
            </section>
          ) : demoData ? (
            <>
              {error && (
                <section className="forecast-state-card forecast-error">
                  <h2>Gagal memperbarui data</h2>
                  <p>{error}</p>
                  <p>Data sebelumnya tetap ditampilkan.</p>
                </section>
              )}

              {loading && (
                <p>Sedang memperbarui data forecasting...</p>
              )}

              <DemoForecasting
                data={demoData}
                salesData={salesData}
                salesError={salesError}
                onRefresh={() => void fetchForecast()}
              />
            </>
          ) : null}
        </div>
      </main>
    </div>
  );
}
