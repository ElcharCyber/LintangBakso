'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BarChart3, CalendarDays, RefreshCw, TrendingUp } from 'lucide-react';
import PageHeader from '@/components/shared/PageHeader';

import Sidebar from '@/components/layout/sidebar';
import Header from '@/components/layout/header';
import { useSidebar } from '@/hooks/use-sidebar';

import DashboardFilters, {
  type DashboardPeriod,
  type SalesChannelFilter,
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
import {
  DICTIONARY_MENU_CATEGORIES,
  getMenuCategory,
  MENU_CATEGORY_OPTIONS,
} from '@/lib/menu-categories';

import type {
  SalesData,
  ForecastingData,
  MarketTrendsData,
  MenuCategory,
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

function matchesSalesChannel(
  rawChannel: string | null | undefined,
  filter: SalesChannelFilter,
): boolean {
  if (!filter) return true;
  const normalized = (rawChannel ?? '').trim().toLowerCase().replace(/[\s_-]+/g, '');
  if (filter === 'dine_in') {
    return normalized.includes('dinein') || normalized === 'dine';
  }
  if (filter === 'take_away') {
    return (
      normalized.includes('takeaway') ||
      normalized.includes('bungkus') ||
      normalized.includes('pickup')
    );
  }
  return true;
}

function getDateRange(
  period: DashboardPeriod,
  customStartDate: string,
  customEndDate: string,
) {
  if (period === 'single_day') {
    if (!customStartDate) return {};
    return {
      startDate: customStartDate,
      endDate: customStartDate,
    };
  }

  if (period === 'custom') {
    if (!customStartDate || !customEndDate) return {};

    return {
      startDate: customStartDate,
      endDate: customEndDate,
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
  const { sidebarOpen, toggleSidebar, setSidebarOpen } = useSidebar();

  const [selectedPeriod, setSelectedPeriod] =
    useState<DashboardPeriod>('30days');

  const [menuSearch, setMenuSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<MenuCategory | ''>(
    '',
  );
  const [selectedChannel, setSelectedChannel] =
    useState<SalesChannelFilter>('');
  const [selectedPayment, setSelectedPayment] = useState('');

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
      const result = await getForecastingWithMeta(7);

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
      const result = await getMarketTrends(true, true);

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
    const paymentKey = selectedPayment.trim().toLowerCase();

    return sales.filter((sale) => {
      if (keyword && !sale.menuName.toLowerCase().includes(keyword)) {
        return false;
      }
      if (
        selectedCategory &&
        getMenuCategory(sale.menuName) !== selectedCategory
      ) {
        return false;
      }
      if (!matchesSalesChannel(sale.salesChannel, selectedChannel)) {
        return false;
      }
      if (
        paymentKey &&
        (sale.paymentMethod ?? '').trim().toLowerCase() !== paymentKey
      ) {
        return false;
      }
      return true;
    });
  }, [salesData, menuSearch, selectedCategory, selectedChannel, selectedPayment]);

  const availableCategories = useMemo(() => {
    const present = new Set<MenuCategory>();
    for (const sale of salesData?.sales ?? []) {
      present.add(getMenuCategory(sale.menuName));
    }
    for (const day of forecastData?.forecasts ?? []) {
      for (const item of day.items) {
        present.add(getMenuCategory(item.menuName));
      }
    }
    const ordered = MENU_CATEGORY_OPTIONS.filter((cat) => present.has(cat));
    return ordered.length > 0 ? ordered : DICTIONARY_MENU_CATEGORIES;
  }, [salesData, forecastData]);

  const filteredForecastData = useMemo<ForecastingData | null>(() => {
    if (!forecastData) return null;
    const keyword = menuSearch.trim().toLowerCase();
    if (!selectedCategory && !keyword) return forecastData;

    return {
      ...forecastData,
      forecasts: forecastData.forecasts.map((day) => ({
        ...day,
        items: day.items.filter((item) => {
          if (keyword && !item.menuName.toLowerCase().includes(keyword)) {
            return false;
          }
          if (
            selectedCategory &&
            getMenuCategory(item.menuName) !== selectedCategory
          ) {
            return false;
          }
          return true;
        }),
      })),
    };
  }, [forecastData, selectedCategory, menuSearch]);

  const paymentMethods = useMemo(() => {
    return Array.from(
      new Set(
        (salesData?.sales ?? [])
          .map((sale) => sale.paymentMethod?.trim() ?? '')
          .filter(
            (m) =>
              m.length > 0 && m.toLowerCase() !== 'tidak diketahui',
          ),
      ),
    ).sort((a, b) => a.localeCompare(b, 'id-ID'));
  }, [salesData]);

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

  // Rentang 1 hari, 7 hari, & 1 bulan memakai tanggal penjualan terbaru sebagai acuan.
  const filteredSalesData = useMemo<SalesData | null>(() => {
    if (!salesData) return null;

    let filteredSales = searchedSales;

    if (selectedPeriod === '1day' && latestSalesDate) {
      filteredSales = searchedSales.filter(
        (sale) => sale.date === latestSalesDate,
      );
    } else if (selectedPeriod === 'single_day' && customStartDate) {
      filteredSales = searchedSales.filter(
        (sale) => sale.date === customStartDate,
      );
    } else if (
      (selectedPeriod === '7days' || selectedPeriod === '30days') &&
      latestSalesDate
    ) {
      const endDate = new Date(`${latestSalesDate}T12:00:00+07:00`);
      const offsetDays = selectedPeriod === '7days' ? 6 : 29;
      endDate.setDate(endDate.getDate() - offsetDays);
      const startDate = getJakartaDate(endDate);

      filteredSales = searchedSales.filter(
        (sale) => sale.date >= startDate && sale.date <= latestSalesDate,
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
  }, [salesData, searchedSales, selectedPeriod, latestSalesDate, customStartDate]);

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
        userRole="owner"
      />

      <main className="owner-dashboard-main">
        <Header
          title="Dashboard Forecasting"
          description="Selamat datang kembali, Owner! Pantau penjualan dan proyeksi bisnis."
          onMenuClick={toggleSidebar}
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
            defaultSingleDate={latestSalesDate}
            selectedCategory={selectedCategory}
            onCategoryChange={setSelectedCategory}
            categoryOptions={availableCategories}
            selectedChannel={selectedChannel}
            onChannelChange={setSelectedChannel}
            selectedPayment={selectedPayment}
            onPaymentChange={setSelectedPayment}
            paymentMethods={paymentMethods}
          />

          <div className="dashboard-api-meta">
            <div className="dashboard-api-meta-list">
              <div
                className="dashboard-api-meta-item"
                title={`Respons API: ${formatResponseTimestamp(salesTimestamp)}`}
              >
                <span className="dashboard-api-meta-icon">
                  <CalendarDays size={15} />
                </span>
                <div className="dashboard-api-meta-copy">
                  <strong>
                    Penjualan Terakhir: {formatDateLabel(latestSalesDate)}
                  </strong>
                  <small>
                    Data terakhir{salesLoading ? ' · Memuat...' : ''}
                  </small>
                </div>
              </div>

              <div
                className="dashboard-api-meta-item"
                title={`Respons API: ${formatResponseTimestamp(forecastTimestamp)}`}
              >
                <span className="dashboard-api-meta-icon">
                  <TrendingUp size={15} />
                </span>
                <div className="dashboard-api-meta-copy">
                  <strong>
                    Proyeksi Demand: {formatDateLabel(forecastEndDate)}
                  </strong>
                  <small>
                    Batas proyeksi{forecastLoading ? ' · Memuat...' : ''}
                  </small>
                </div>
              </div>

              <div
                className="dashboard-api-meta-item"
                title={`Respons API: ${formatResponseTimestamp(trendsTimestamp)}`}
              >
                <span className="dashboard-api-meta-icon">
                  <BarChart3 size={15} />
                </span>
                <div className="dashboard-api-meta-copy">
                  <strong>
                    Prediksi Tren Pasar: {formatDateLabel(latestTrendDate)}
                  </strong>
                  <small>
                    Batas prediksi{trendsLoading ? ' · Memuat...' : ''}
                  </small>
                </div>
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

          {/* Row 1: Analisis Penjualan + Kontribusi Kategori */}
          <div className="owner-dashboard-grid owner-dashboard-grid--analytics">
            <DailySalesChart
              data={filteredSalesData}
              loading={salesLoading}
              period={selectedPeriod}
            />

            <CategorySalesChart
              data={filteredSalesData}
              loading={salesLoading}
            />
          </div>

          {/* Row 2: Metode Pembayaran + Saluran Penjualan + Jam Puncak */}
          <div className="owner-dashboard-grid owner-dashboard-grid--three">
            <PaymentMethodChart
              data={filteredSalesData}
              loading={salesLoading}
            />

            <SalesChannelChart
              data={filteredSalesData}
              loading={salesLoading}
            />

            <PeakHoursChart
              data={filteredSalesData}
              loading={salesLoading}
            />
          </div>

          {/* Row 3: Smart Belanja + Proyeksi Hari Ini */}
          <div className="owner-dashboard-grid owner-dashboard-grid--ops">
            <SmartShoppingSection />

            <MenuPreparationTable
              data={filteredForecastData}
              loading={forecastLoading}
              error={forecastError}
            />
          </div>

          {/* Row 4: Proyeksi 1 Bulan Terakhir + Ringkasan AI */}
          <div className="owner-dashboard-grid owner-dashboard-grid--two">
            <MenuForecastSection
              data={filteredForecastData}
              isFallback={forecastFallback}
              loading={forecastLoading}
              error={forecastError}
              onRetry={handleForecastRetry}
              period={selectedPeriod === '7days' ? '7days' : 'month'}
            />

            <AIExecutiveSummary
              data={trendsData?.executiveSummary ?? null}
              loading={trendsLoading}
              error={trendsError}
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
