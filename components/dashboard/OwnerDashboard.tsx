'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import PageHeader from '@/components/shared/PageHeader';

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
import PeakHoursChart from '@/components/dashboard/PeakHoursChart';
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

function getDateRange(
  period: DashboardPeriod,
  customStartDate: string,
  customEndDate: string,
) {
  const today = getJakartaDate(new Date());
  const currentYear = Number(today.slice(0, 4));

  if (period === 'all') {
    return {};
  }

  if (period === 'custom') {
    if (!customStartDate || !customEndDate) return {};

    return {
      startDate: customStartDate,
      endDate: customEndDate,
    };
  }

  if (period === '7days' || period === '30days') {
    if (period === '7days') {
      // Tujuh hari dihitung dari tanggal penjualan terbaru
      // karena data historis mungkin belum sampai hari ini.
      return {};
    }

    const start = new Date(`${today}T12:00:00+07:00`);

    start.setDate(start.getDate() - 29);

    return {
      startDate: getJakartaDate(start),
      endDate: today,
    };
  }

  if (period === 'previous-month') {
    const target = new Date(`${today}T12:00:00+07:00`);

    target.setDate(1);
    target.setMonth(target.getMonth() - 2);

    const startDate = getJakartaDate(target);
    const lastDay = new Date(
      target.getFullYear(),
      target.getMonth() + 1,
      0,
    );

    return {
      startDate,
      endDate: getJakartaDate(lastDay),
    };
  }

  const quarters: Record<string, [number, number]> = {
    q1: [1, 3],
    q2: [4, 6],
    q3: [7, 9],
  };

  const quarter = quarters[period];

  if (quarter) {
    const [startMonth, endMonth] = quarter;

    const startDate = `${currentYear}-${String(startMonth).padStart(2, '0')}-01`;
    const lastDay = new Date(currentYear, endMonth, 0);
    const endDate = getJakartaDate(lastDay);

    return {
      startDate,
      endDate,
    };
  }

  return {};
}

function formatResponseTimestamp(timestamp: string | null): string {
  if (!timestamp) return 'Belum tersedia';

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

function formatDateLabel(date: string): string {
  if (!date) return 'Belum tersedia';

  const parsedDate = new Date(`${date}T00:00:00+07:00`);

  if (Number.isNaN(parsedDate.getTime())) {
    return 'Belum tersedia';
  }

  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    dateStyle: 'long',
  }).format(parsedDate);
}

export default function OwnerDashboard() {
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const [selectedPeriod, setSelectedPeriod] =
    useState<DashboardPeriod>('all');

  const [menuSearch, setMenuSearch] = useState('');

  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');

  const [refreshing, setRefreshing] = useState(false);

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
  const [forecastTimestamp, setForecastTimestamp] = useState<string | null>(
    null,
  );

  // Market trends state
  const [trendsData, setTrendsData] =
    useState<MarketTrendsData | null>(null);
  const [trendsFallback, setTrendsFallback] = useState(false);
  const [trendsLoading, setTrendsLoading] = useState(true);
  const [trendsError, setTrendsError] = useState<string | null>(null);
  const [trendsTimestamp, setTrendsTimestamp] = useState<string | null>(
    null,
  );

  // Mencegah respons request lama menimpa data terbaru.
  const salesRequestId = useRef(0);
  const forecastRequestId = useRef(0);
  const trendsRequestId = useRef(0);

  // =========================================================
  // LOAD SALES - digunakan untuk Refresh dan Retry
  // =========================================================

  const loadSales = useCallback(async () => {
    const requestId = ++salesRequestId.current;

    try {
      const result = await getSalesWithMeta(
        getDateRange(
          selectedPeriod,
          customStartDate,
          customEndDate,
        ),
      );

      if (requestId !== salesRequestId.current) return;

      setSalesData(result.data);
      setSalesError(null);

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
  }, [selectedPeriod, customStartDate, customEndDate]);

  // =========================================================
  // LOAD FORECASTING - digunakan untuk Refresh dan Retry
  // =========================================================

  const loadForecasting = useCallback(async () => {
    const requestId = ++forecastRequestId.current;

    try {
      const result = await getForecastingWithMeta(30);

      if (requestId !== forecastRequestId.current) return;

      setForecastData(result.data);
      setForecastFallback(result.meta?.isFallback === true);
      setForecastError(null);

      if (result.meta?.timestamp) {
        setForecastTimestamp(result.meta.timestamp);
      }
    } catch (error) {
      if (requestId !== forecastRequestId.current) return;

      setForecastError(
        error instanceof Error
          ? error.message
          : 'Gagal mengambil data proyeksi permintaan.',
      );
    } finally {
      if (requestId === forecastRequestId.current) {
        setForecastLoading(false);
      }
    }
  }, []);

  // =========================================================
  // LOAD MARKET TRENDS - digunakan untuk Refresh
  // =========================================================

  const loadTrends = useCallback(async () => {
    const requestId = ++trendsRequestId.current;

    try {
      const result = await getMarketTrends(true);

      if (requestId !== trendsRequestId.current) return;

      setTrendsData(result.data);
      setTrendsFallback(result.meta?.isFallback === true);
      setTrendsError(null);

      if (result.meta?.timestamp) {
        setTrendsTimestamp(result.meta.timestamp);
      }
    } catch (error) {
      if (requestId !== trendsRequestId.current) return;

      setTrendsError(
        error instanceof Error
          ? error.message
          : 'Gagal mengambil data tren pasar.',
      );
    } finally {
      if (requestId === trendsRequestId.current) {
        setTrendsLoading(false);
      }
    }
  }, []);

  // =========================================================
  // EFFECT SALES
  // Request langsung dijalankan tanpa memanggil loadSales.
  // =========================================================

  useEffect(() => {
    let active = true;
    const requestId = ++salesRequestId.current;

    getSalesWithMeta(
      getDateRange(
        selectedPeriod,
        customStartDate,
        customEndDate,
      ),
    )
      .then((result) => {
        if (!active || requestId !== salesRequestId.current) return;

        setSalesData(result.data);
        setSalesError(null);

        if (result.meta?.timestamp) {
          setSalesTimestamp(result.meta.timestamp);
        }
      })
      .catch((error: unknown) => {
        if (!active || requestId !== salesRequestId.current) return;

        setSalesError(
          error instanceof Error
            ? error.message
            : 'Gagal mengambil data penjualan.',
        );
      })
      .finally(() => {
        if (active && requestId === salesRequestId.current) {
          setSalesLoading(false);
        }
      });

    return () => {
      active = false;
      salesRequestId.current += 1;
    };
  }, [selectedPeriod, customStartDate, customEndDate]);

  // =========================================================
  // EFFECT FORECASTING
  // =========================================================

  useEffect(() => {
    let active = true;
    const requestId = ++forecastRequestId.current;

    getForecastingWithMeta(7)
      .then((result) => {
        if (!active || requestId !== forecastRequestId.current) return;

        setForecastData(result.data);
        setForecastFallback(result.meta?.isFallback === true);
        setForecastError(null);

        if (result.meta?.timestamp) {
          setForecastTimestamp(result.meta.timestamp);
        }
      })
      .catch((error: unknown) => {
        if (!active || requestId !== forecastRequestId.current) return;

        setForecastError(
          error instanceof Error
            ? error.message
            : 'Gagal mengambil data proyeksi permintaan.',
        );
      })
      .finally(() => {
        if (active && requestId === forecastRequestId.current) {
          setForecastLoading(false);
        }
      });

    return () => {
      active = false;
      forecastRequestId.current += 1;
    };
  }, []);

  // =========================================================
  // EFFECT MARKET TRENDS
  // =========================================================

  useEffect(() => {
    let active = true;
    const requestId = ++trendsRequestId.current;

    getMarketTrends()
      .then((result) => {
        if (!active || requestId !== trendsRequestId.current) return;

        setTrendsData(result.data);
        setTrendsFallback(result.meta?.isFallback === true);
        setTrendsError(null);

        if (result.meta?.timestamp) {
          setTrendsTimestamp(result.meta.timestamp);
        }
      })
      .catch((error: unknown) => {
        if (!active || requestId !== trendsRequestId.current) return;

        setTrendsError(
          error instanceof Error
            ? error.message
            : 'Gagal mengambil data tren pasar.',
        );
      })
      .finally(() => {
        if (active && requestId === trendsRequestId.current) {
          setTrendsLoading(false);
        }
      });

    return () => {
      active = false;
      trendsRequestId.current += 1;
    };
  }, []);

  // =========================================================
  // FILTER HANDLERS
  // =========================================================

  const handlePeriodChange = useCallback((period: DashboardPeriod) => {
    setSalesLoading(true);
    setSalesError(null);
    setSelectedPeriod(period);
  }, []);

  const handleCustomStartDateChange = useCallback((value: string) => {
    setSalesLoading(true);
    setSalesError(null);
    setCustomStartDate(value);
  }, []);

  const handleCustomEndDateChange = useCallback((value: string) => {
    setSalesLoading(true);
    setSalesError(null);
    setCustomEndDate(value);
  }, []);

  // =========================================================
  // REFRESH SELURUH DATA DASHBOARD
  // =========================================================

  const handleDashboardRefresh = useCallback(async () => {
    if (refreshing) return;

    setRefreshing(true);

    setSalesLoading(true);
    setSalesError(null);

    setForecastLoading(true);
    setForecastError(null);

    setTrendsLoading(true);
    setTrendsError(null);

    try {
      await Promise.all([
        loadSales(),
        loadForecasting(),
        loadTrends(),
      ]);
    } finally {
      setRefreshing(false);
    }
  }, [
    refreshing,
    loadSales,
    loadForecasting,
    loadTrends,
  ]);

  // =========================================================
  // PENCARIAN NAMA MENU
  // =========================================================

  const searchedSales = useMemo(() => {
    const sales = salesData?.sales ?? [];
    const keyword = menuSearch.trim().toLowerCase();

    if (!keyword) return sales;

    return sales.filter((sale) =>
      sale.menuName.toLowerCase().includes(keyword),
    );
  }, [salesData, menuSearch]);

  const menuNames = useMemo(() => {
    return Array.from(
      new Set(
        (salesData?.sales ?? []).map((sale) => sale.menuName),
      ),
    ).sort((a, b) => a.localeCompare(b, 'id-ID'));
  }, [salesData]);

  const latestSalesDate = useMemo(() => {
    return (salesData?.sales ?? []).reduce(
      (latest, sale) =>
        sale.date > latest ? sale.date : latest,
      '',
    );
  }, [salesData]);

  const forecastEndDate = useMemo(() => {
    const dates = (forecastData?.forecasts ?? [])
      .map((forecast) => forecast.date)
      .filter(Boolean)
      .sort();

    return dates[dates.length - 1] ?? '';
  }, [forecastData]);

  const latestTrendDate = useMemo(() => {
    const dates = [
      ...(trendsData?.commodities ?? []).map((item) => item.date),
      ...(trendsData?.foodTrends ?? []).map((item) => item.date),
    ]
      .filter(Boolean)
      .sort();

    return dates[dates.length - 1] ?? '';
  }, [trendsData]);

  // Rentang 7 hari memakai tanggal penjualan terbaru sebagai acuan.
  const filteredSalesData = useMemo<SalesData | null>(() => {
    if (!salesData) return null;

    let filteredSales = searchedSales;

    if (selectedPeriod === '7days' && latestSalesDate) {
      const endDate = new Date(
        `${latestSalesDate}T12:00:00+07:00`,
      );

      endDate.setDate(endDate.getDate() - 6);
      const startDate = getJakartaDate(endDate);

      filteredSales = searchedSales.filter(
        (sale) =>
          sale.date >= startDate && sale.date <= latestSalesDate,
      );
    }

    return {
      ...salesData,
      sales: filteredSales,
      summary: {
        totalRevenue: filteredSales.reduce(
          (total, sale) => total + sale.revenue,
          0,
        ),
        totalPortions: filteredSales.reduce(
          (total, sale) => total + sale.quantity,
          0,
        ),
      },
    };
  }, [salesData, searchedSales, selectedPeriod, latestSalesDate]);

  // =========================================================
  // RETRY HANDLERS
  // =========================================================

  const handleSalesRetry = useCallback(() => {
    setSalesLoading(true);
    setSalesError(null);
    void loadSales();
  }, [loadSales]);

  const handleForecastRetry = useCallback(() => {
    setForecastLoading(true);
    setForecastError(null);
    void loadForecasting();
  }, [loadForecasting]);

  // =========================================================
  // RENDER
  // =========================================================

  return (
    <div className="owner-dashboard">
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <main className="owner-dashboard-main">
        <Header
          title="Dashboard Forecasting"
          description="Selamat datang kembali, Owner! Pantau penjualan dan proyeksi bisnis."
          onMenuClick={() => setSidebarOpen((prev) => !prev)}
        />
        <div className="owner-dashboard-content">
          {/* Kontrol Dashboard */}
          <PageHeader
            title="Kontrol Dashboard"
            description="Kelola tampilan dan perbarui data penjualan, proyeksi, serta tren pasar."
            action={
              <button
                type="button"
                className="sales-history-button"
                onClick={() => void handleDashboardRefresh()}
                disabled={refreshing}
              >
                <RefreshCw
                  size={18}
                  className={refreshing ? 'animate-spin' : ''}
                />
                {refreshing ? 'Memperbarui...' : 'Perbarui Data'}
              </button>
            }
          />

          <DashboardFilters
            menuSearch={menuSearch}
            onMenuSearchChange={setMenuSearch}
            menuNames={menuNames}
            selectedPeriod={selectedPeriod}
            onPeriodChange={handlePeriodChange}
            customStartDate={customStartDate}
            customEndDate={customEndDate}
            onCustomStartDateChange={handleCustomStartDateChange}
            onCustomEndDateChange={handleCustomEndDateChange}
          />

          <div className="dashboard-api-meta">
            <p className="dashboard-api-meta-title">
              <span className="dashboard-api-meta-dot" />
              Status Data & Periode
            </p>

            <div className="dashboard-api-meta-list">
              <div className="dashboard-api-meta-item">
                <strong>Penjualan terakhir</strong>
                <span>
                  {formatDateLabel(latestSalesDate)}
                </span>
                <small>
                  Data penjualan terakhir yang sudah diinput.
                  Respons API: {formatResponseTimestamp(salesTimestamp)}
                  {salesLoading ? ' (Memuat...)' : ''}
                </small>
              </div>

              <div className="dashboard-api-meta-item">
                <strong>Proyeksi demand sampai</strong>
                <span>{formatDateLabel(forecastEndDate)}</span>
                <small>
                  Batas tanggal hasil proyeksi permintaan.
                  Respons API: {formatResponseTimestamp(forecastTimestamp)}
                  {forecastLoading ? ' (Memuat...)' : ''}
                </small>
              </div>

              <div className="dashboard-api-meta-item">
                <strong>Prediksi tren pasar sampai</strong>
                <span>{formatDateLabel(latestTrendDate)}</span>
                <small>
                  Batas tanggal prediksi tren pasar terbaru.
                  Respons API: {formatResponseTimestamp(trendsTimestamp)}
                  {trendsLoading ? ' (Memuat...)' : ''}
                </small>
              </div>
            </div>
          </div>

          {salesError && (
            <div className="dashboard-api-error" role="alert">
              <p>Data penjualan belum dapat dimuat.</p>
              <p>{salesError}</p>

              <button
                type="button"
                onClick={handleSalesRetry}
                disabled={salesLoading}
              >
                {salesLoading ? 'Memuat...' : 'Coba Lagi'}
              </button>
            </div>
          )}

          <SalesSummary
            data={filteredSalesData}
            loading={salesLoading}
          />

          <div className="owner-dashboard-grid owner-dashboard-grid--three">
            <div className="owner-dashboard-grid-item owner-dashboard-span-two">
              <DailySalesChart
                data={filteredSalesData}
                loading={salesLoading}
                period={selectedPeriod}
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

          <div className="owner-dashboard-grid owner-dashboard-grid--two">
            <CategorySalesChart
              data={filteredSalesData}
              loading={salesLoading}
            />

            <PaymentMethodChart
              data={filteredSalesData}
              loading={salesLoading}
            />
          </div>

          {/* Baris 2: Saluran Penjualan dan Jam Puncak Kunjungan */}
          <div className="owner-dashboard-grid owner-dashboard-grid--two">
            <SalesChannelChart
              data={filteredSalesData}
              loading={salesLoading}
            />

            <PeakHoursChart
              data={filteredSalesData}
              loading={salesLoading}
            />
          </div>

          <div className="owner-dashboard-grid owner-dashboard-grid--two">
            <SmartShoppingSection />

            <MenuPreparationTable
              data={forecastData}
              loading={forecastLoading}
              error={forecastError}
            />
          </div>

          <MenuForecastSection
            data={forecastData}
            isFallback={forecastFallback}
            loading={forecastLoading}
            error={forecastError}
            onRetry={handleForecastRetry}
            period={
              selectedPeriod === '7days'
                ? '7days'
                : selectedPeriod === 'all' ||
                    selectedPeriod === '30days' ||
                    selectedPeriod === 'previous-month' ||
                    selectedPeriod === 'q1' ||
                    selectedPeriod === 'q2' ||
                    selectedPeriod === 'q3' ||
                    selectedPeriod === 'custom'
                  ? 'month'
                  : 'today'
            }
          />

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
