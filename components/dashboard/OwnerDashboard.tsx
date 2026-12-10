
'use client';

import { useCallback, useEffect, useState } from 'react';

import Sidebar from '@/components/layout/sidebar';
import Header from '@/components/layout/header';

import DashboardFilters, {
  type DashboardPeriod,
} from '@/components/dashboard/DashboardFilters';

import SalesSummary from '@/components/dashboard/SalesSummary';
import DailySalesChart from '@/components/dashboard/DailySalesChart';
import CategorySalesChart from '@/components/dashboard/CategorySalesChart';
import PaymentMethodChart from '@/components/dashboard/PaymentMethodChart';
import SalesChannelChart from '@/components/dashboard/SalesChannelChart';
import AIExecutiveSummary from '@/components/dashboard/AIExecutiveSummary';
import MenuForecastSection from '@/components/dashboard/MenuForecastSection';
import SmartShoppingSection from '@/components/dashboard/SmartShoppingSection';
import MarketTrendSection from '@/components/dashboard/MarketTrendSection';
import MenuPreparationTable from '@/components/dashboard/MenuPreparationTable';

import { getSales } from '@/lib/services/sales.service';
import { getForecastingWithMeta } from '@/lib/services/forecasting.service';
import { getMarketTrends } from '@/lib/services/trends.service';
import { aiService, mapNightlyToDashboardData } from '@/lib/ai';

import type {
  SalesData,
  ForecastingData,
  MarketTrendsData,
  ShoppingListData,
} from '@/lib/types';

function getJakartaDate(date: Date): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);

  const year = parts.find((part) => part.type === 'year')?.value;
  const month = parts.find((part) => part.type === 'month')?.value;
  const day = parts.find((part) => part.type === 'day')?.value;

  return `${year}-${month}-${day}`;
}

function getDateRange(period: DashboardPeriod) {
  const today = getJakartaDate(new Date());

  if (period === 'today') {
    return {
      startDate: today,
      endDate: today,
    };
  }

  if (period === '7days') {
    const start = new Date(`${today}T00:00:00+07:00`);
    start.setDate(start.getDate() - 6);

    return {
      startDate: getJakartaDate(start),
      endDate: today,
    };
  }

  return {
    startDate: `${today.slice(0, 7)}-01`,
    endDate: today,
  };
}

export default function OwnerDashboard() {
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const [selectedPeriod, setSelectedPeriod] =
    useState<DashboardPeriod>('today');

  const [salesData, setSalesData] = useState<SalesData | null>(null);
  const [salesLoading, setSalesLoading] = useState(true);
  const [salesError, setSalesError] = useState<string | null>(null);

  const [forecastData, setForecastData] =
    useState<ForecastingData | null>(null);
  const [forecastFallback, setForecastFallback] = useState(false);
  const [forecastLoading, setForecastLoading] = useState(true);
  const [forecastError, setForecastError] = useState<string | null>(null);

  const [trendsData, setTrendsData] =
    useState<MarketTrendsData | null>(null);
  const [trendsFallback, setTrendsFallback] = useState(false);
  const [trendsLoading, setTrendsLoading] = useState(true);
  const [trendsError, setTrendsError] = useState<string | null>(null);

  const [aiRunning, setAiRunning] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [shoppingRefreshKey, setShoppingRefreshKey] = useState(0);
  const [shoppingOverrideData, setShoppingOverrideData] =
    useState<ShoppingListData | null>(null);

  const loadSales = useCallback(async () => {
    setSalesLoading(true);
    setSalesError(null);

    try {
      const range = getDateRange(selectedPeriod);
      const result = await getSales(range);

      setSalesData(result);
    } catch (error) {
      setSalesData(null);

      setSalesError(
        error instanceof Error
          ? error.message
          : 'Gagal mengambil data penjualan.',
      );
    } finally {
      setSalesLoading(false);
    }
  }, [selectedPeriod]);

  const loadForecasting = useCallback(async () => {
    setForecastLoading(true);
    setForecastError(null);

    try {
      const result = await getForecastingWithMeta(7);

      setForecastData(result.data);
      setForecastFallback(result.meta?.isFallback === true);
    } catch (error) {
      setForecastData(null);
      setForecastFallback(false);

      setForecastError(
        error instanceof Error
          ? error.message
          : 'Gagal mengambil data proyeksi permintaan.',
      );
    } finally {
      setForecastLoading(false);
    }
  }, []);

  const handleRecalculateAi = useCallback(async () => {
    setAiRunning(true);
    setAiError(null);

    try {
      const nightly = await aiService.runNightly({
        target_date: getJakartaDate(new Date()),
        force_rerun: true,
      });

      const mapped = mapNightlyToDashboardData(nightly);

      if (mapped.forecastData) {
        setForecastData(mapped.forecastData);
        setForecastFallback(false);
        setForecastError(null);
      }

      if (mapped.trendsData) {
        setTrendsData(mapped.trendsData);
        setTrendsFallback(false);
        setTrendsError(null);
      }

      if (mapped.shoppingData) {
        setShoppingOverrideData(mapped.shoppingData);
      }

      const [forecastResult, trendsResult] = await Promise.allSettled([
        getForecastingWithMeta(7),
        getMarketTrends(),
      ]);

      if (
        forecastResult.status === 'fulfilled' &&
        forecastResult.value.data.forecasts.length > 0
      ) {
        setForecastData(forecastResult.value.data);
        setForecastFallback(forecastResult.value.meta?.isFallback === true);
        setForecastError(null);
      }

      if (
        trendsResult.status === 'fulfilled' &&
        (trendsResult.value.data.executiveSummary !== null ||
          trendsResult.value.data.commodities.length > 0 ||
          trendsResult.value.data.foodTrends.length > 0)
      ) {
        setTrendsData(trendsResult.value.data);
        setTrendsFallback(trendsResult.value.meta?.isFallback === true);
        setTrendsError(null);
      }

      setShoppingRefreshKey((prev) => prev + 1);
    } catch (error) {
      setAiError(
        error instanceof Error
          ? error.message
          : 'Gagal menjalankan ulang layanan AI.',
      );
    } finally {
      setAiRunning(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function fetchInitialSales() {
      try {
        const range = getDateRange(selectedPeriod);
        const result = await getSales(range);

        if (cancelled) return;

        setSalesData(result);
        setSalesError(null);
      } catch (error) {
        if (cancelled) return;

        setSalesData(null);
        setSalesError(
          error instanceof Error
            ? error.message
            : 'Gagal mengambil data penjualan.',
        );
      } finally {
        if (!cancelled) {
          setSalesLoading(false);
        }
      }
    }

    void fetchInitialSales();

    return () => {
      cancelled = true;
    };
  }, [selectedPeriod]);

  useEffect(() => {
    let cancelled = false;

    async function fetchInitialForecasting() {
      try {
        const result = await getForecastingWithMeta(7);

        if (cancelled) return;

        setForecastData(result.data);
        setForecastFallback(result.meta?.isFallback === true);
        setForecastError(null);
      } catch (error) {
        if (cancelled) return;

        setForecastData(null);
        setForecastFallback(false);
        setForecastError(
          error instanceof Error
            ? error.message
            : 'Gagal mengambil data proyeksi permintaan.',
        );
      } finally {
        if (!cancelled) {
          setForecastLoading(false);
        }
      }
    }

    void fetchInitialForecasting();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function fetchInitialTrends() {
      try {
        const result = await getMarketTrends();

        if (cancelled) return;

        setTrendsData(result.data);
        setTrendsFallback(result.meta?.isFallback === true);
        setTrendsError(null);
      } catch (error) {
        if (cancelled) return;

        setTrendsData(null);
        setTrendsFallback(false);
        setTrendsError(
          error instanceof Error
            ? error.message
            : 'Gagal mengambil data tren pasar.',
        );
      } finally {
        if (!cancelled) {
          setTrendsLoading(false);
        }
      }
    }

    void fetchInitialTrends();

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="owner-dashboard">
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <main className="owner-dashboard-main">
        <Header
          onMenuClick={() => setSidebarOpen((prev) => !prev)}
        />

        <div className="owner-dashboard-content">
          <DashboardFilters
            selectedPeriod={selectedPeriod}
            onPeriodChange={setSelectedPeriod}
            onRecalculateAi={() => void handleRecalculateAi()}
            aiRunning={aiRunning}
          />

          {aiError && (
            <div
              className="dashboard-api-error"
              role="alert"
            >
              <p>Hitung ulang AI gagal dijalankan.</p>
              <p>{aiError}</p>

              <button
                type="button"
                onClick={() => void handleRecalculateAi()}
                disabled={aiRunning}
              >
                Coba Lagi
              </button>
            </div>
          )}

          {salesError && (
            <div
              className="dashboard-api-error"
              role="alert"
            >
              <p>Data penjualan belum dapat dimuat.</p>
              <p>{salesError}</p>

              <button
                type="button"
                onClick={() => void loadSales()}
              >
                Coba Lagi
              </button>
            </div>
          )}

          <SalesSummary
            data={salesData}
            loading={salesLoading}
          />

          <div className="owner-dashboard-grid owner-dashboard-grid--three">
            <div className="owner-dashboard-grid-item owner-dashboard-span-two">
              <DailySalesChart
                data={salesData}
                loading={salesLoading}
              />
            </div>

            <div className="owner-dashboard-grid-item">
              <AIExecutiveSummary
                data={trendsData?.executiveSummary ?? null}
              />
            </div>
          </div>

          <div className="owner-dashboard-grid owner-dashboard-grid--three">
            <CategorySalesChart
              data={salesData}
              loading={salesLoading}
            />

            <PaymentMethodChart />
            <SalesChannelChart />
          </div>

          <MenuForecastSection
            data={forecastData}
            isFallback={forecastFallback}
            loading={forecastLoading}
            error={forecastError}
            onRetry={() => void loadForecasting()}
            period={selectedPeriod}
          />

          <div className="owner-dashboard-grid owner-dashboard-grid--two">
            <SmartShoppingSection
              refreshKey={shoppingRefreshKey}
              overrideData={shoppingOverrideData}
            />

            <MenuPreparationTable
              data={forecastData}
              loading={forecastLoading}
              error={forecastError}
            />
          </div>

          <MarketTrendSection
            data={trendsData}
            loading={trendsLoading}
            error={trendsError}
            isFallback={trendsFallback}
          />
        </div>
      </main>
    </div>
  );
}
