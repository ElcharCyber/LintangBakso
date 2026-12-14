
'use client';

import { useCallback, useEffect, useState } from 'react';

import Sidebar from '@/components/layout/sidebar';
import Header from '@/components/layout/header';
import { useSidebar } from '@/hooks/use-sidebar';
import DemoForecasting from '@/components/forecasting/DemoForecasting';

import { getForecastingWithMeta } from '@/lib/services/forecasting.service';
import { getSalesWithMeta } from '@/lib/services/sales.service';

import type {
  ForecastingData,
  DailyForecast,
  ForecastingSummary,
} from '@/lib/types';

interface ActualForecastRecord {
  date: string;
  menuId: string;
  menuName: string;
  quantity: number;
  revenue: number;
}

interface ActualDailyMenu {
  date: string;
  menuId: string;
  menuName: string;
  quantity: number;
  revenue: number;
}

interface ForecastSimulationFile {
  target_date: string;
  model: string;
  shifted_sales: {
    sale_date: string;
    menu_id: string;
    quantity: number;
    status: string;
    menus: {
      name: string;
      price: number;
    };
  }[];
  forecasts: {
    date: string;
    items: {
      menu_id: string;
      menu_name: string;
      predicted_quantity: number;
      lower_bound: number;
      upper_bound: number;
      estimated_revenue: number;
    }[];
  }[];
}

function createEmptyForecastData(): ForecastingData {
  return {
    generatedAt: new Date().toISOString(),
    modelUsed: 'Belum tersedia',
    periodDays: 0,
    forecasts: [],
    summary: {
      peakDemandDay: '',
      topPredictedMenu: '',
      expectedRevenueTrend: 0,
    },
  };
}

function calculateForecastSummary(
  forecasts: DailyForecast[],
): ForecastingSummary {
  if (forecasts.length === 0) {
    return {
      peakDemandDay: '',
      topPredictedMenu: '',
      expectedRevenueTrend: 0,
    };
  }

  let peakDemandDay = '';
  let peakDemandQuantity = -1;

  const menuTotals = new Map<string, number>();
  const dailyRevenues: number[] = [];

  for (const day of forecasts) {
    let dailyQuantity = 0;
    let dailyRevenue = 0;

    for (const item of day.items) {
      dailyQuantity += item.predictedQuantity;
      dailyRevenue += item.estimatedRevenue;

      menuTotals.set(
        item.menuId,
        (menuTotals.get(item.menuId) ?? 0) +
          item.predictedQuantity,
      );
    }

    if (dailyQuantity > peakDemandQuantity) {
      peakDemandQuantity = dailyQuantity;
      peakDemandDay = day.date;
    }

    dailyRevenues.push(dailyRevenue);
  }

  let topPredictedMenu = '';
  let topMenuQuantity = -1;

  for (const day of forecasts) {
    for (const item of day.items) {
      const total = menuTotals.get(item.menuId) ?? 0;

      if (total > topMenuQuantity) {
        topMenuQuantity = total;
        topPredictedMenu = item.menuName;
      }
    }
  }

  let expectedRevenueTrend = 0;

  if (dailyRevenues.length >= 2) {
    const middle = Math.floor(dailyRevenues.length / 2);

    const firstHalf = dailyRevenues.slice(0, middle);
    const secondHalf = dailyRevenues.slice(middle);

    const firstAverage =
      firstHalf.reduce((sum, value) => sum + value, 0) /
      firstHalf.length;

    const secondAverage =
      secondHalf.reduce((sum, value) => sum + value, 0) /
      secondHalf.length;

    if (firstAverage > 0) {
      expectedRevenueTrend = Number(
        (
          ((secondAverage - firstAverage) / firstAverage) *
          100
        ).toFixed(2),
      );
    }
  }

  return {
    peakDemandDay,
    topPredictedMenu,
    expectedRevenueTrend,
  };
}

async function loadForecastSimulation(): Promise<{
  actuals: ActualForecastRecord[];
  forecastData: ForecastingData;
}> {
  const response = await fetch(
    '/demo/forecast-simulation-2026-09-24.json',
    { cache: 'no-store' },
  );

  if (!response.ok) {
    throw new Error(
      `Gagal membaca file simulasi. HTTP ${response.status}`,
    );
  }

  const simulation =
    (await response.json()) as ForecastSimulationFile;

  // Agregasi penjualan aktual berdasarkan tanggal dan menu.
  const actualMap = new Map<string, ActualDailyMenu>();

  for (const sale of simulation.shifted_sales) {
    if (sale.status !== 'sale') continue;

    const date = sale.sale_date.slice(0, 10);

    if (!date || !sale.menu_id) continue;

    const key = `${date}::${sale.menu_id}`;

    const existing = actualMap.get(key) ?? {
      date,
      menuId: sale.menu_id,
      menuName: sale.menus.name,
      quantity: 0,
      revenue: 0,
    };

    const quantity = Number(sale.quantity) || 0;
    const price = Number(sale.menus.price) || 0;

    existing.quantity += quantity;
    existing.revenue += quantity * price;

    actualMap.set(key, existing);
  }

  const actuals = [...actualMap.values()].sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      a.menuName.localeCompare(b.menuName),
  );

  // Ambil prediksi masing-masing tanggal dari JSON.
  const simulatedForecasts: DailyForecast[] =
    simulation.forecasts.map((day) => ({
      date: day.date,
      items: day.items.map((item) => ({
        menuId: item.menu_id,
        menuName: item.menu_name,
        predictedQuantity:
          Number(item.predicted_quantity) || 0,
        lowerBound: Number(item.lower_bound) || 0,
        upperBound: Number(item.upper_bound) || 0,
        estimatedRevenue:
          Number(item.estimated_revenue) || 0,
      })),
    }));

  const forecastData: ForecastingData = {
    generatedAt: new Date().toISOString(),
    modelUsed: simulation.model,
    periodDays: simulatedForecasts.length,
    forecasts: simulatedForecasts,
    summary: calculateForecastSummary(simulatedForecasts),
  };

  return {
    actuals,
    forecastData,
  };
}

export default function ForecastingPage() {
  const { sidebarOpen, toggleSidebar, setSidebarOpen } = useSidebar();

  const [forecastData, setForecastData] =
    useState<ForecastingData | null>(null);

  const [actualData, setActualData] =
    useState<ActualForecastRecord[]>([]);

  const [isFallback, setIsFallback] = useState(false);
  const [fallbackReason, setFallbackReason] = useState('');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [salesError, setSalesError] = useState('');

  const fetchForecast = useCallback(async () => {
    setLoading(true);
    setError('');
    setSalesError('');

    const simulationMode =
      typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).get(
        'simulation',
      ) === 'true';

    // MODE SIMULASI LOKAL.
    // Tidak memanggil API penjualan atau forecasting.
    if (simulationMode) {
      try {
        const simulation = await loadForecastSimulation();

        setActualData(simulation.actuals);
        setForecastData(simulation.forecastData);

        setIsFallback(true);
        setFallbackReason(
          'SIMULASI LOKAL: penjualan aktual 18–24 September 2026 dan prediksi 25 September–1 Oktober 2026.',
        );

        console.info('[SIMULASI FORECASTING]', {
          tanggalAktualPertama:
            simulation.actuals[0]?.date ?? 'Tidak tersedia',
          tanggalAktualTerakhir:
            simulation.actuals.at(-1)?.date ?? 'Tidak tersedia',
          jumlahDataAktual: simulation.actuals.length,
          totalPorsiAktual: simulation.actuals.reduce(
            (sum, item) => sum + item.quantity,
            0,
          ),
          jumlahHariForecast:
            simulation.forecastData.forecasts.length,
          jumlahMenu:
            simulation.forecastData.forecasts[0]?.items.length ?? 0,
          totalPrediksiHarian:
            simulation.forecastData.forecasts[0]?.items.reduce(
              (sum, item) => sum + item.predictedQuantity,
              0,
            ) ?? 0,
          totalPrediksiTujuhHari:
            simulation.forecastData.forecasts.reduce(
              (sum, day) =>
                sum +
                day.items.reduce(
                  (dailySum, item) =>
                    dailySum + item.predictedQuantity,
                  0,
                ),
              0,
            ),
        });
      } catch (simulationError) {
        console.error(
          '[SIMULASI FORECASTING] Gagal:',
          simulationError,
        );

        setForecastData(createEmptyForecastData());
        setActualData([]);
        setIsFallback(false);
        setFallbackReason('');

        setError(
          simulationError instanceof Error
            ? simulationError.message
            : 'Gagal memuat data simulasi.',
        );
      } finally {
        setLoading(false);
      }

      return;
    }

    // MODE NORMAL: gunakan API yang sudah ada.
    let mappedActuals: ActualForecastRecord[] = [];
    let latestActualDate = '';

    // 1. Ambil seluruh riwayat penjualan aktual.
    try {
      const salesResult = await getSalesWithMeta();
      const sales = salesResult.data.sales ?? [];

      const dailyMenuMap = new Map<string, ActualDailyMenu>();

      for (const sale of sales) {
        const date = sale.date.slice(0, 10);

        if (!date) continue;

        const menuId = sale.menuId;
        const key = `${date}::${menuId}`;

        const existing = dailyMenuMap.get(key) ?? {
          date,
          menuId,
          menuName: sale.menuName,
          quantity: 0,
          revenue: 0,
        };

        existing.quantity += Number(sale.quantity) || 0;
        existing.revenue += Number(sale.revenue) || 0;

        dailyMenuMap.set(key, existing);
      }

      mappedActuals = Array.from(dailyMenuMap.values()).sort(
        (a, b) =>
          a.date.localeCompare(b.date) ||
          a.menuName.localeCompare(b.menuName),
      );

      const sortedDates = mappedActuals
        .map((item) => item.date)
        .sort();

      latestActualDate = sortedDates.at(-1) ?? '';

      setActualData(mappedActuals);

      console.info('[AUDIT PENJUALAN AKTUAL]', {
        totalTransaksi: sales.length,
        totalMenu: new Set(
          sales.map((sale) => sale.menuId),
        ).size,
        totalDataHarian: mappedActuals.length,
        tanggalPertama: sortedDates[0] ?? 'Tidak ada',
        tanggalTerakhir: latestActualDate || 'Tidak ada',
        totalPorsi: sales.reduce(
          (total, sale) =>
            total + (Number(sale.quantity) || 0),
          0,
        ),
        transaksi: sales,
      });
    } catch (salesFetchError) {
      console.error(
        '[Forecasting] Gagal mengambil penjualan aktual:',
        salesFetchError,
      );

      setActualData([]);
      setSalesError(
        salesFetchError instanceof Error
          ? salesFetchError.message
          : 'Gagal mengambil riwayat penjualan aktual.',
      );
    }

    // 2. Ambil hasil forecasting dari API.
    try {
      const result = await getForecastingWithMeta(7);

      const receivedForecasts =
        result.data?.forecasts ?? [];

      // 3. Hanya tampilkan prediksi setelah aktual terakhir.
      const futureForecasts = receivedForecasts
        .filter((day) => {
          const forecastDate = day.date.slice(0, 10);

          if (!latestActualDate) return true;

          return forecastDate > latestActualDate;
        })
        .sort((a, b) => a.date.localeCompare(b.date));

      const filteredForecastData: ForecastingData = {
        ...(result.data ?? createEmptyForecastData()),
        periodDays: futureForecasts.length,
        forecasts: futureForecasts,
        summary: calculateForecastSummary(futureForecasts),
      };

      setForecastData(filteredForecastData);

      setIsFallback(result.meta?.isFallback === true);
      setFallbackReason(result.meta?.fallbackReason ?? '');

      console.info('[AUDIT FORECASTING]', {
        tanggalAktualTerakhir:
          latestActualDate || 'Tidak ada',
        totalPrediksiDiterima: receivedForecasts.length,
        totalPrediksiSetelahAktual: futureForecasts.length,
        tanggalPrediksiPertama:
          futureForecasts[0]?.date ?? 'Tidak tersedia',
        tanggalPrediksiTerakhir:
          futureForecasts.at(-1)?.date ?? 'Tidak tersedia',
        model: result.data?.modelUsed ?? 'Tidak tersedia',
        isFallback: result.meta?.isFallback === true,
        fallbackReason: result.meta?.fallbackReason ?? '',
      });

      if (
        receivedForecasts.length > 0 &&
        futureForecasts.length === 0
      ) {
        setError(
          'Hasil forecasting tersedia, tetapi seluruh tanggal prediksinya tidak berada setelah tanggal penjualan aktual terakhir. Diperlukan hasil forecasting terbaru dari backend.',
        );
      }
    } catch (forecastError) {
      console.error(
        '[Forecasting] Gagal mengambil hasil forecasting:',
        forecastError,
      );

      setForecastData(createEmptyForecastData());
      setIsFallback(false);
      setFallbackReason('');

      setError(
        forecastError instanceof Error
          ? forecastError.message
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

  const hasActualData = actualData.length > 0;
  const hasForecastData =
    (forecastData?.forecasts.length ?? 0) > 0;

  return (
    <div className="owner-dashboard">
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <main className="owner-dashboard-main">
        <Header
          title="Proyeksi Demand"
          description="Visualisasi penjualan aktual dan proyeksi permintaan untuk membantu perencanaan operasional."
          onMenuClick={toggleSidebar}
        />

        <div className="owner-dashboard-content forecast-page-content">
          {loading && !forecastData ? (
            <section className="forecast-state-card">
              <div className="forecast-loading-spinner" />
              <p>
                Sedang mengambil data forecasting dan penjualan aktual...
              </p>
            </section>
          ) : (
            <>
              {error && (
                <section className="forecast-state-card forecast-error">
                  <h2>
                    {hasForecastData
                      ? 'Informasi forecasting'
                      : 'Proyeksi belum tersedia'}
                  </h2>

                  <p>{error}</p>

                  {!hasForecastData && hasActualData && (
                    <p>
                      Riwayat penjualan aktual tetap ditampilkan.
                      Menunggu hasil proyeksi terbaru dari backend.
                    </p>
                  )}

                  {!hasActualData && !hasForecastData && (
                    <button
                      type="button"
                      onClick={() => void fetchForecast()}
                      disabled={loading}
                      className="forecast-primary-button"
                    >
                      {loading ? 'Memuat...' : 'Coba Lagi'}
                    </button>
                  )}
                </section>
              )}

              {salesError && (
                <section className="forecast-state-card forecast-error">
                  <h2>Data aktual tidak berhasil dimuat</h2>
                  <p>{salesError}</p>
                </section>
              )}

              {loading && (
                <p>Sedang memperbarui data forecasting...</p>
              )}

              {forecastData && (
                <DemoForecasting
                  data={forecastData}
                  actuals={actualData}
                  isFallback={isFallback}
                  fallbackReason={fallbackReason}
                  onRefresh={() => void fetchForecast()}
                />
              )}
            </>
          )}
        </div>
      </main>
    </div>
  );
}
