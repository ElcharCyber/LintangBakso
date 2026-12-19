
'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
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
import { useSidebar } from '@/hooks/use-sidebar';
import SalesUpload from '@/components/sales/SalesUpload';
import SalesAnalytics from '@/components/sales/SalesAnalytics';
import DashboardFilters, {
  type DashboardPeriod,
  type SalesChannelFilter,
} from '@/components/dashboard/DashboardFilters';

import { getSales } from '@/lib/services/sales.service';
import { getMarketTrends } from '@/lib/services/trends.service';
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

export default function SalesPage() {
  const router = useRouter();
  const { sidebarOpen, toggleSidebar, setSidebarOpen } = useSidebar();
  const [salesData, setSalesData] = useState<SalesData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadMessage, setLoadMessage] = useState('');
  const [menuSearch, setMenuSearch] = useState('');
  const [selectedPeriod, setSelectedPeriod] =
    useState<DashboardPeriod>('30days');
  const [selectedChannel, setSelectedChannel] =
    useState<SalesChannelFilter>('');
  const [selectedPayment, setSelectedPayment] = useState('');
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');
  const [uploadSuccess, setUploadSuccess] =
    useState<SalesUploadResult | null>(null);
  const [syncStage, setSyncStage] = useState<
    'idle' | 'nightly' | 'summary' | 'done' | 'warning'
  >('idle');
  const [syncMessage, setSyncMessage] = useState('');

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
    const paymentKey = selectedPayment.trim().toLowerCase();
    const sales = salesData?.sales ?? [];

    return sales.filter((sale) => {
      if (keyword && !sale.menuName.toLowerCase().includes(keyword)) {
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
  }, [salesData, menuSearch, selectedChannel, selectedPayment]);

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
      (latest, sale) => (sale.date > latest ? sale.date : latest),
      '',
    );
  }, [salesData]);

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
    } else if (selectedPeriod === '7days' || selectedPeriod === '30days') {
      if (latestSalesDate) {
        const start = new Date(`${latestSalesDate}T12:00:00+07:00`);
        const offsetDays = selectedPeriod === '7days' ? 6 : 29;
        start.setDate(start.getDate() - offsetDays);
        const startDate = getJakartaDate(start);

        filteredSales = searchedSales.filter(
          (sale) =>
            sale.date >= startDate && sale.date <= latestSalesDate,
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
  }, [salesData, searchedSales, selectedPeriod, latestSalesDate, customStartDate]);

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
    const warnings: string[] = [];

    // 1. Tunggu perhitungan ulang proyeksi 7 hari (POST /api/ai/run-nightly -> Railway /run-nightly)
    setSyncStage('nightly');
    setSyncMessage('Menghitung ulang proyeksi 7 hari & daftar belanja...');
    try {
      const nightlyRes = await fetch('/api/ai/run-nightly', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });

      if (!nightlyRes.ok) {
        const errBody = await nightlyRes.json().catch(() => null);
        warnings.push(
          errBody?.message ?? 'Perhitungan ulang proyeksi 7 hari mengalami kendala.',
        );
      }
    } catch {
      warnings.push('Tidak dapat menghubungi endpoint proyeksi otomatis.');
    }

    // 2. Setelah run-nightly selesai, refresh Ringkasan AI dengan force_refresh=true
    setSyncStage('summary');
    setSyncMessage('Memperbarui Ringkasan AI dan Radar Tren...');
    try {
      await getMarketTrends(true, true);
    } catch {
      warnings.push('Pembaruan otomatis Ringkasan AI belum selesai.');
    }

    // 3. Reload state halaman penjualan & segarkan cache route Next.js untuk Dashboard
    await loadSales(
      getDateRange(
        selectedPeriod,
        customStartDate,
        customEndDate,
      ),
    );
    router.refresh();

    if (warnings.length > 0) {
      setSyncStage('warning');
      setSyncMessage(warnings.join(' '));
    } else {
      setSyncStage('done');
      setSyncMessage('Proyeksi 7 hari & Ringkasan AI berhasil diperbarui otomatis.');
    }
  }

  return (
    <div className="owner-dashboard">
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <main className="owner-dashboard-main">
        <Header
          onMenuClick={toggleSidebar}
          title="Data Penjualan"
          description="Kelola dan unggah laporan penjualan Bakso Lintang"
        />

        <div className="owner-dashboard-content sales-page-content">
          {/* 1. Bagian Atas: Upload Laporan & Riwayat File */}
          <div className="sales-upload-section-bar">
            <div>
              <h2 className="sales-section-heading">Unggah Laporan Kasir</h2>
              <p className="sales-section-subheading">
                Unggah file CSV atau Excel mentah dari aplikasi kasir untuk memperbarui data dan proyeksi otomatis.
              </p>
            </div>

            <Link
              href="/sales/history"
              className="sales-history-button"
            >
              <Clock3 size={17} />
              Riwayat Upload
            </Link>
          </div>

          <SalesUpload onSuccess={handleUploadSuccess} />

          {uploadSuccess && (
            <div className="sales-upload-success" role="status">
              <div>
                <strong>CSV berhasil dimuat</strong>
                <p>
                  {uploadSuccess.fileName} ·{' '}
                  {uploadSuccess.processedRows} baris diproses.
                  {syncStage !== 'idle' && syncMessage ? ` ${syncMessage}` : ''}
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

          {/* 2. Bagian Tengah: Filter & Strip Ringkasan Kompak */}
          <div className="sales-records-divider">
            <div>
              <h2 className="sales-section-heading">Rincian Data Penjualan</h2>
              <p className="sales-section-subheading">
                Filter transaksi berdasarkan nama menu atau rentang tanggal.
              </p>
            </div>

            <div className="sales-compact-summary" aria-label="Ringkasan hasil filter">
              <span className="sales-compact-chip">
                <Coins size={15} />
                Omzet:{' '}
                <strong>
                  {filteredSalesData
                    ? formatRupiah(filteredSalesData.summary.totalRevenue)
                    : loading
                      ? 'Memuat...'
                      : '—'}
                </strong>
              </span>
              <span className="sales-compact-chip">
                <ShoppingBasket size={15} />
                Terjual:{' '}
                <strong>
                  {filteredSalesData
                    ? `${filteredSalesData.summary.totalPortions.toLocaleString('id-ID')} porsi`
                    : loading
                      ? 'Memuat...'
                      : '—'}
                </strong>
              </span>
            </div>
          </div>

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
            defaultSingleDate={latestSalesDate}
            selectedChannel={selectedChannel}
            onChannelChange={setSelectedChannel}
            selectedPayment={selectedPayment}
            onPaymentChange={setSelectedPayment}
            paymentMethods={paymentMethods}
          />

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

          {/* 3. Bagian Bawah: Analitik & Tabel Rincian Penjualan */}
          <SalesAnalytics
            data={filteredSalesData}
            loading={loading}
          />
        </div>
      </main>
    </div>
  );
}
