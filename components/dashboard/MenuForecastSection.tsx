
'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowRight,
  CalendarDays,
  ChartNoAxesCombined,
  RefreshCw,
  TrendingUp,
} from 'lucide-react';

import type { ForecastingData } from '@/lib/types';

interface MenuForecastItem {
  menuId: string;
  menuName: string;
  predictedQuantity: number;
  lowerBound: number;
  upperBound: number;
  estimatedRevenue: number;
}

interface MenuForecastSectionProps {
  data: ForecastingData | null;
  isFallback: boolean;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  period: 'today' | '7days' | 'month';
}

const formatNumber = (value: number) =>
  new Intl.NumberFormat('id-ID').format(value);

const formatCurrency = (value: number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(value);

export default function MenuForecastSection({
  data,
  isFallback,
  loading,
  error,
  onRetry,
  period,
}: MenuForecastSectionProps) {
  const menuItems = useMemo<MenuForecastItem[]>(() => {
    if (!data) return [];

    const grouped = new Map<string, MenuForecastItem>();

    const selectedDays =
      period === 'today'
        ? data.forecasts.slice(0, 1)
        : period === '7days'
          ? data.forecasts.slice(0, 7)
          : data.forecasts;

    selectedDays.forEach((day) => {
      day.items.forEach((item) => {
        const existing = grouped.get(item.menuId);

        if (existing) {
          existing.predictedQuantity += item.predictedQuantity;
          existing.lowerBound += item.lowerBound;
          existing.upperBound += item.upperBound;
          existing.estimatedRevenue += item.estimatedRevenue;
        } else {
          grouped.set(item.menuId, {
            menuId: item.menuId,
            menuName: item.menuName,
            predictedQuantity: item.predictedQuantity,
            lowerBound: item.lowerBound,
            upperBound: item.upperBound,
            estimatedRevenue: item.estimatedRevenue,
          });
        }
      });
    });

    return Array.from(grouped.values()).sort(
      (a, b) => b.predictedQuantity - a.predictedQuantity,
    );
  }, [data, period]);

  const hasData = menuItems.length > 0;

  const formatDate = (date: string) =>
    new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'Asia/Jakarta',
    }).format(new Date(`${date.slice(0, 10)}T00:00:00+07:00`));

  const selectedForecasts =
    period === 'today'
      ? data?.forecasts.slice(0, 1)
      : period === '7days'
        ? data?.forecasts.slice(0, 7)
        : data?.forecasts;

  const forecastDates = (selectedForecasts ?? [])
    .map((item) => item.date)
    .filter(Boolean)
    .sort();

  const firstDate = forecastDates?.[0];
  const lastDate = forecastDates?.[forecastDates.length - 1];

  return (
    <section className="menu-forecast-card">
      <div className="menu-forecast-header">
        <div>
          <div className="menu-forecast-heading">
            <ChartNoAxesCombined size={20} />
            <h2 className="menu-forecast-title">
              {period === 'today'
                ? 'Proyeksi Hari Ini'
                : period === '7days'
                  ? 'Proyeksi 7 Hari Terakhir'
                  : 'Proyeksi 1 Bulan Terakhir'}
            </h2>
          </div>

          <p className="menu-forecast-description">
            Perkiraan kebutuhan setiap menu berdasarkan hasil forecasting
          </p>
        </div>

        <span className="menu-forecast-status">
          {loading
            ? hasData
              ? 'Memperbarui...'
              : 'Memuat Data'
            : error
              ? hasData
                ? 'Data Sebelumnya'
                : 'Tidak Tersedia'
              : isFallback
                ? 'Model Fallback'
                : data
                  ? 'Data Terbaru'
                  : 'Belum Tersedia'}
        </span>
      </div>

      <div className="menu-forecast-period">
        <CalendarDays size={17} />

        <span>
          Periode proyeksi:{' '}
          {period === 'today'
            ? '1 hari'
            : period === '7days'
              ? '7 hari'
              : `${data?.periodDays ?? 30} hari`}
          {firstDate && lastDate
            ? ` (${formatDate(firstDate)} – ${formatDate(lastDate)})`
            : ' ke depan'}
        </span>
      </div>

      {loading && !hasData && (
        <div className="dashboard-empty" role="status">
          Sedang mengambil data proyeksi permintaan...
        </div>
      )}

      {loading && hasData && (
        <div className="dashboard-empty" role="status">
          Memperbarui data proyeksi. Menampilkan hasil sebelumnya sementara.
        </div>
      )}

      {error && (
        <div className="dashboard-empty" role="alert">
          <div className="flex items-center gap-2">
            <AlertCircle size={17} />
            <span>
              {hasData
                ? 'Pembaruan gagal. Data proyeksi sebelumnya tetap ditampilkan.'
                : error}
            </span>
          </div>

          <button
            type="button"
            className="dashboard-filter-button"
            onClick={onRetry}
            disabled={loading}
            style={{ marginTop: 12 }}
          >
            <RefreshCw size={14} />
            Coba Lagi
          </button>
        </div>
      )}

      {!loading && !error && !hasData && (
        <div className="dashboard-empty">
          Data proyeksi belum tersedia. Silakan tunggu proses forecasting
          selesai.
        </div>
      )}

      {hasData && (
        <>
          <div className="menu-forecast-table-scroll">
            <table className="menu-forecast-table">
              <thead>
                <tr>
                  <th>Nama Menu</th>
                  <th>Prediksi Permintaan</th>
                  <th>Rentang Prediksi</th>
                  <th>Estimasi Pendapatan</th>
                </tr>
              </thead>

              <tbody>
                {menuItems.map((item) => (
                  <tr key={item.menuId}>
                    <td>
                      <div className="menu-forecast-table-menu">
                        <TrendingUp size={16} />
                        <span>{item.menuName}</span>
                      </div>
                    </td>
                    <td>
                      {formatNumber(item.predictedQuantity)} porsi
                    </td>
                    <td>
                      {formatNumber(item.lowerBound)} –{' '}
                      {formatNumber(item.upperBound)} porsi
                    </td>
                    <td>
                      {formatCurrency(item.estimatedRevenue)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="menu-forecast-footer">
            <p className="menu-forecast-note">
              {isFallback
                ? 'Proyeksi menggunakan model fallback sesuai informasi dari API.'
                : `Menampilkan proyeksi ${menuItems.length} menu berdasarkan data API.`}
            </p>

            <Link
              href="/forecasting"
              className="menu-forecast-detail-button"
            >
              Lihat Detail Proyeksi <ArrowRight size={15} />
            </Link>
          </div>
        </>
      )}
    </section>
  );
}
