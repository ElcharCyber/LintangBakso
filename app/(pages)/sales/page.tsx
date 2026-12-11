
'use client';

import Link from 'next/link';
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  Clock3,
  Coins,
  ShoppingBasket,
} from 'lucide-react';

import Sidebar from '@/components/layout/sidebar';
import Header from '@/components/layout/header';
import PageHeader from '@/components/shared/PageHeader';
import StatCard from '@/components/shared/StatCard';
import SalesUpload from '@/components/sales/SalesUpload';
import SalesAnalytics from '@/components/sales/SalesAnalytics';
import DashboardFilters, {
  type DashboardPeriod,
} from '@/components/dashboard/DashboardFilters';

import { getSales } from '@/lib/services/sales.service';
import type {
  SalesData,
  SalesUploadResult,
} from '@/lib/types';

function formatRupiah(value: number) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(value);
}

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

  if (period === 'all') return {};

  if (period === 'custom') {
    if (!customStartDate || !customEndDate) return {};

    return {
      startDate: customStartDate,
      endDate: customEndDate,
    };
  }

  if (period === '7days') return {};

  if (period === '30days') {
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

    const lastDay = new Date(
      target.getFullYear(),
      target.getMonth() + 1,
      0,
    );

    return {
      startDate: getJakartaDate(target),
      endDate: getJakartaDate(lastDay),
    };
  }

  const currentYear = Number(today.slice(0, 4));
  const quarters: Record<string, [number, number]> = {
    q1: [1, 3],
    q2: [4, 6],
    q3: [7, 9],
  };
  const quarter = quarters[period];

  if (quarter) {
    const [startMonth, endMonth] = quarter;
    const lastDay = new Date(currentYear, endMonth, 0);

    return {
      startDate: `${currentYear}-${String(startMonth).padStart(2, '0')}-01`,
      endDate: getJakartaDate(lastDay),
    };
  }

  return {};
}

export default function SalesPage() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [salesData, setSalesData] = useState<SalesData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadMessage, setLoadMessage] = useState('');
  const [menuSearch, setMenuSearch] = useState('');
  const [selectedPeriod, setSelectedPeriod] =
    useState<DashboardPeriod>('all');
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');
  const [uploadSuccess, setUploadSuccess] =
    useState<SalesUploadResult | null>(null);

  const loadSales = useCallback(async (params = {}) => {
    setLoading(true);
    setLoadMessage('');

    try {
      const result = await getSales(params);

      setSalesData(result);
      setLoadMessage('');
    } catch (error) {
      // Pertahankan data sebelumnya jika refresh gagal.
      setLoadMessage(
        error instanceof Error
          ? error.message
          : 'Data penjualan belum dapat dimuat.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    getSales(
      getDateRange(
        selectedPeriod,
        customStartDate,
        customEndDate,
      ),
    )
      .then((result) => {
        if (active) {
          setSalesData(result);
          setLoadMessage('');
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setLoadMessage(
            error instanceof Error
              ? error.message
              : 'Data penjualan belum dapat dimuat.',
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [
    selectedPeriod,
    customStartDate,
    customEndDate,
  ]);

  const searchedSales = useMemo(() => {
    const keyword = menuSearch.trim().toLowerCase();
    const sales = salesData?.sales ?? [];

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

  const filteredSalesData = useMemo<SalesData | null>(() => {
    if (!salesData) return null;

    let filteredSales = searchedSales;

    if (selectedPeriod === '7days') {
      const latestDate = (salesData.sales ?? []).reduce(
        (latest, sale) =>
          sale.date > latest ? sale.date : latest,
        '',
      );

      if (latestDate) {
        const start = new Date(`${latestDate}T12:00:00+07:00`);
        start.setDate(start.getDate() - 6);
        const startDate = getJakartaDate(start);

        filteredSales = searchedSales.filter(
          (sale) =>
            sale.date >= startDate && sale.date <= latestDate,
        );
      }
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
  }, [salesData, searchedSales, selectedPeriod]);

  function handlePeriodChange(period: DashboardPeriod) {
    setLoading(true);
    setLoadMessage('');
    setSelectedPeriod(period);
  }

  function handleCustomStartDateChange(value: string) {
    setLoading(true);
    setLoadMessage('');
    setCustomStartDate(value);
  }

  function handleCustomEndDateChange(value: string) {
    setLoading(true);
    setLoadMessage('');
    setCustomEndDate(value);
  }
  
  async function handleUploadSuccess(result: SalesUploadResult) {
    setUploadSuccess(result);

    await loadSales(
      getDateRange(
        selectedPeriod,
        customStartDate,
        customEndDate,
      ),
    );
  }

  return (
    <div className="owner-dashboard">
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <main className="owner-dashboard-main">
        <Header
          onMenuClick={() => setSidebarOpen((previous) => !previous)}
          title="Data Penjualan"
          description="Kelola dan unggah laporan penjualan Bakso Lintang"
        />

        <div className="owner-dashboard-content sales-page-content">
          <PageHeader
            title="Data Penjualan"
            description="Unggah dan pantau data transaksi penjualan Bakso Lintang."
            action={
              <Link
                href="/sales/history"
                className="sales-history-button"
              >
                <Clock3 size={18} />
                Riwayat Upload
              </Link>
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
            onCustomStartDateChange={
              handleCustomStartDateChange
            }
            onCustomEndDateChange={
              handleCustomEndDateChange
            }
          />

          <div className="sales-summary-grid sales-page-stat-grid">
            <StatCard
              title="Total Pendapatan"
              value={
                filteredSalesData
                  ? formatRupiah(
                      filteredSalesData.summary.totalRevenue,
                    )
                  : loading
                    ? 'Memuat...'
                    : '—'
              }
              description="Total pendapatan penjualan"
              icon={<Coins size={22} />}
            />

            <StatCard
              title="Total Porsi Terjual"
              value={
                filteredSalesData
                  ? filteredSalesData.summary.totalPortions.toLocaleString(
                      'id-ID',
                    )
                  : loading
                    ? 'Memuat...'
                    : '—'
              }
              description="Jumlah seluruh porsi terjual"
              icon={<ShoppingBasket size={22} />}
            />

          </div>

          {loadMessage && (
            <div className="sales-data-notice" role="alert">
              <p>
                {salesData
                  ? 'Gagal memperbarui data penjualan.'
                  : 'Data penjualan belum tersedia.'}
              </p>

              <span>
                {loadMessage}
                {salesData &&
                  ' Data sebelumnya tetap ditampilkan.'}
              </span>

              <button
                type="button"
                onClick={() =>
                  void loadSales(
                    getDateRange(
                      selectedPeriod,
                      customStartDate,
                      customEndDate,
                    ),
                  )
                }
                disabled={loading}
              >
                {loading ? 'Memuat...' : 'Coba Lagi'}
              </button>
            </div>
          )}

          <SalesAnalytics
            data={filteredSalesData}
            loading={loading}
          />

          <SalesUpload onSuccess={handleUploadSuccess} />

          {uploadSuccess && (
            <div className="sales-upload-success" role="status">
              <div>
                <strong>CSV berhasil dimuat</strong>
                <p>
                  {uploadSuccess.fileName} ·{' '}
                  {uploadSuccess.processedRows} baris diproses.
                </p>
              </div>

              <Link
                href={`/sales/history/${uploadSuccess.batchId}`}
                className="sales-upload-success-button"
              >
                Lihat Rincian CSV
              </Link>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
