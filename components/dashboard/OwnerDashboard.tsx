
'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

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

import { getSalesWithMeta } from '@/lib/services/sales.service';
import { getForecastingWithMeta } from '@/lib/services/forecasting.service';
import { getMarketTrends } from '@/lib/services/trends.service';

import type {
  SalesData,
  ForecastingData,
  MarketTrendsData,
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

function formatResponseTimestamp(
  timestamp: string | null,
): string {
  if (!timestamp) {
    return 'Belum tersedia';
  }

  const date = new Date(timestamp);

  if (Number.isNaN(date.getTime())) {
    return 'Belum tersedia';
  }

  return `${new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date)} WIB`;
}

export default function OwnerDashboard() {
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const [selectedPeriod, setSelectedPeriod] =
    useState<DashboardPeriod>('today');

  // Sales state
  const [salesData, setSalesData] = useState<SalesData | null>(null);
  const [salesLoading, setSalesLoading] = useState(true);
  const [salesError, setSalesError] = useState<string | null>(null);
  const [salesTimestamp, setSalesTimestamp] = useState<string | null>(null);

  // Forecasting state
  const [forecastData, setForecastData] =
    useState<ForecastingData | null>(null);
  const [forecastFallback, setForecastFallback] = useState(false);
  const [forecastLoading, setForecastLoading] = useState(true);
  const [forecastError, setForecastError] = useState<string | null>(null);
  const [forecastTimestamp, setForecastTimestamp] = useState<string | null>(null);

  // Market trends state
  const [trendsData, setTrendsData] =
    useState<MarketTrendsData | null>(null);
  const [trendsFallback, setTrendsFallback] = useState(false);
  const [trendsLoading, setTrendsLoading] = useState(true);
  const [trendsError, setTrendsError] = useState<string | null>(null);
  const [trendsTimestamp, setTrendsTimestamp] = useState<string | null>(null);

  // Sales request controller
  const salesRequestId = useRef(0);

  // Retry penjualan
  const loadSales = useCallback(async () => {
    const requestId = ++salesRequestId.current;

    setSalesLoading(true);
    setSalesError(null);

    try {
      const result = await getSalesWithMeta(getDateRange(selectedPeriod));

      if (requestId !== salesRequestId.current) return;

      setSalesData(result.data);

      if (result.meta?.timestamp) {
        setSalesTimestamp(result.meta.timestamp);
      }
    } catch (error) {
      if (requestId !== salesRequestId.current) return;

      setSalesError(
        error instanceof Error
          ? error.message
          : 'Gagal mengambil data penjualan.',
      );
    } finally {
      if (requestId === salesRequestId.current) {
        setSalesLoading(false);
      }
    }
  }, [selectedPeriod]);

  // Initial load dan perubahan periode penjualan
  useEffect(() => {
    const requestId = ++salesRequestId.current;
    let cancelled = false;

    async function fetchSales() {
      try {
        const result = await getSalesWithMeta(getDateRange(selectedPeriod));

        if (cancelled || requestId !== salesRequestId.current) return;

        setSalesData(result.data);

        if (result.meta?.timestamp) {
          setSalesTimestamp(result.meta.timestamp);
        }

        setSalesError(null);
      } catch (error) {
        if (cancelled || requestId !== salesRequestId.current) return;

        setSalesError(
          error instanceof Error
            ? error.message
            : 'Gagal mengambil data penjualan.',
        );
      } finally {
        if (!cancelled && requestId === salesRequestId.current) {
          setSalesLoading(false);
        }
      }
    }

    void fetchSales();

    return () => {
      cancelled = true;
      salesRequestId.current += 1;
    };
  }, [selectedPeriod]);

  // Retry forecasting
  const loadForecasting = useCallback(async () => {
    setForecastLoading(true);
    setForecastError(null);

    try {
      const result = await getForecastingWithMeta(7);

      setForecastData(result.data);
      setForecastFallback(result.meta?.isFallback === true);

      if (result.meta?.timestamp) {
        setForecastTimestamp(result.meta.timestamp);
      }
    } catch (error) {
      setForecastError(
        error instanceof Error
          ? error.message
          : 'Gagal mengambil data proyeksi permintaan.',
      );
    } finally {
      setForecastLoading(false);
    }
  }, []);

  // Initial load forecasting
  useEffect(() => {
    let cancelled = false;

    async function fetchForecasting() {
      try {
        const result = await getForecastingWithMeta(7);

        if (cancelled) return;

        setForecastData(result.data);
        setForecastFallback(result.meta?.isFallback === true);

        if (result.meta?.timestamp) {
          setForecastTimestamp(result.meta.timestamp);
        }

        setForecastError(null);
      } catch (error) {
        if (cancelled) return;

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

    void fetchForecasting();

    return () => {
      cancelled = true;
    };
  }, []);

  // Initial load market trends
  useEffect(() => {
    let cancelled = false;

    async function fetchTrends() {
      try {
        const result = await getMarketTrends();

        if (cancelled) return;

        setTrendsData(result.data);
        setTrendsFallback(result.meta?.isFallback === true);

        if (result.meta?.timestamp) {
          setTrendsTimestamp(result.meta.timestamp);
        }

        setTrendsError(null);
      } catch (error) {
        if (cancelled) return;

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

    void fetchTrends();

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
            onPeriodChange={(period) => {
              setSalesLoading(true);
              setSelectedPeriod(period);
            }}
          />

          <div className="dashboard-api-meta">
            <p>
              <strong>Respons API terakhir</strong>
            </p>

            <p>
              Penjualan:{' '}
              {formatResponseTimestamp(salesTimestamp)}
              {salesLoading ? ' (Memuat...)' : ''}
            </p>

            <p>
              Proyeksi:{' '}
              {formatResponseTimestamp(forecastTimestamp)}
              {forecastLoading ? ' (Memuat...)' : ''}
            </p>

            <p>
              Tren pasar:{' '}
              {formatResponseTimestamp(trendsTimestamp)}
              {trendsLoading ? ' (Memuat...)' : ''}
            </p>
          </div>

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
                disabled={salesLoading}
              >
                {salesLoading ? 'Memuat...' : 'Coba Lagi'}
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
                loading={trendsLoading}
                error={trendsError}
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
            <SmartShoppingSection />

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
